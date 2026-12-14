import { describe, expect, test } from "bun:test"
import path from "node:path"
import { decode } from "fast-png"
import { GifWriter } from "omggif"
import { Message, ToolMessage, ToolResultPart, Media, UserMessage, TextPart } from "@opencode/ai/effect"
import { boundMedia, unsupportedParts } from "@opencode/core/session/model-request"

const capabilities = (input: string[]) => ({ tools: true, input, output: ["text"] })

describe("SessionModelRequest.unsupportedParts", () => {
  test("composites GIF patches in order for static-only providers and preserves the original for others", () => {
    const bytes = Buffer.alloc(512)
    const gif = new GifWriter(bytes, 2, 1, { palette: [0xff0000, 0x00ff00] })
    gif.addFrame(0, 0, 2, 1, [0, 0], { delay: 5 })
    gif.addFrame(1, 0, 1, 1, [1], { delay: 10, disposal: 3 })
    gif.addFrame(0, 0, 1, 1, [1], { delay: 3, disposal: 2 })
    gif.addFrame(1, 0, 1, 1, [1], { delay: 2 })
    const data = bytes.subarray(0, gif.end())
    const input = [Message.user({ type: "media", media: Media.bytes(data, "image/png"), filename: "run.gif" })]
    const vision = capabilities(["text", "image"])
    const content = unsupportedParts(input, vision, "openai")[0]!.content
    expect(content[0]).toEqual(
      TextPart.make(
        "Animated GIF (4 of 4 frames, 200 ms), in order: #1 at 0 ms, #2 at 50 ms, #3 at 150 ms, #4 at 180 ms.",
      ),
    )
    const red = [255, 0, 0, 255]
    const green = [0, 255, 0, 255]
    expect(
      content.slice(1).map((part) => {
        if (part.type !== "media" || part.media.source.type !== "base64") throw new Error("Expected inline PNG")
        expect(part.media.mediaType).toBe("image/png")
        return Array.from(decode(Buffer.from(part.media.source.data, "base64")).data)
      }),
    ).toEqual([
      [...red, ...red],
      [...red, ...green],
      [...green, ...red],
      [0, 0, 0, 0, ...green],
    ])
    expect(unsupportedParts(input, vision, "other")[0]?.content).toMatchObject([
      { type: "media", media: { mediaType: "image/gif", source: { data } } },
    ])
    expect(unsupportedParts(input, capabilities(["text"]), "openai")[0]?.content).toEqual([
      TextPart.make('ERROR: Cannot read "run.gif" (this model does not support image input). Inform the user.'),
    ])
  })

  test("expands tool GIFs within their result and leaves single-frame GIFs alone", () => {
    const bytes = Buffer.alloc(2048)
    const gif = new GifWriter(bytes, 1, 1, { palette: [0, 0xffffff] })
    gif.addFrame(0, 0, 1, 1, [0])
    const still = bytes.toString("base64", 0, gif.end())
    for (let i = 1; i < 40; i++) gif.addFrame(0, 0, 1, 1, [i % 2], { delay: 1 })
    const data = bytes.toString("base64", 0, gif.end())
    const input = [
      Message.user({ type: "media", media: Media.base64(still, "image/gif") }),
      Message.tool(
        ToolResultPart.make({
          id: "call_1",
          name: "read",
          result: {
            type: "content",
            value: [
              { type: "text", text: "before" },
              { type: "file", uri: `data:image/gif;base64,${data}`, mime: "image/gif", name: "run.gif" },
              { type: "text", text: "after" },
            ],
          },
        }),
      ),
    ]
    const vision = capabilities(["image"])
    expect(unsupportedParts(input, vision, "other")).toBe(input)
    const result = unsupportedParts(input, vision, "openai")
    expect(result[0]).toBe(input[0])
    const tool = result[1]?.content[0]
    if (tool?.type !== "tool-result" || tool.result.type !== "content") throw new Error("Expected tool content")
    const items = tool.result.value
    expect(items).toHaveLength(35)
    expect(items[0]).toEqual({ type: "text", text: "before" })
    expect(items[1]).toMatchObject({ text: expect.stringContaining("32 of 40 frames") })
    expect(items[2]).toMatchObject({
      type: "file",
      mime: "image/png",
      name: "run-frame-1.png",
      uri: expect.stringMatching(/^data:image\/png;base64,iVBOR/),
    })
    expect(items.at(-2)).toMatchObject({ name: "run-frame-40.png" })
    expect(items.at(-1)).toEqual({ type: "text", text: "after" })
  })

  test("replaces unsupported user media with a visible error", () => {
    const messages = unsupportedParts(
      [
        Message.user([
          TextPart.make("Describe these files"),
          { type: "media", media: Media.base64("aGVsbG8=", "image/png"), filename: "logo.png" },
          { type: "media", media: Media.base64("JVBERg==", "application/pdf"), filename: "document.pdf" },
        ]),
      ],
      capabilities(["text"]),
    )

    expect(messages[0]?.content).toEqual([
      TextPart.make("Describe these files"),
      TextPart.make('ERROR: Cannot read "logo.png" (this model does not support image input). Inform the user.'),
      TextPart.make('ERROR: Cannot read "document.pdf" (this model does not support pdf input). Inform the user.'),
    ])
  })

  test("replaces unsupported media nested in tool results", () => {
    const messages = unsupportedParts(
      [
        Message.tool(
          ToolResultPart.make({
            id: "call_1",
            name: "read",
            result: {
              type: "content",
              value: [
                { type: "text", text: "Image read successfully" },
                { type: "file", uri: "data:image/png;base64,aGVsbG8=", mime: "image/png", name: "logo.png" },
              ],
            },
          }),
        ),
      ],
      capabilities(["text"]),
    )

    expect(messages[0]?.content[0]).toMatchObject({
      type: "tool-result",
      result: {
        type: "content",
        value: [
          { type: "text", text: "Image read successfully" },
          {
            type: "text",
            text: 'ERROR: Cannot read "logo.png" (this model does not support image input). Inform the user.',
          },
        ],
      },
    })
  })

  test("classifies stored media by its bare type, ignoring case and parameters", () => {
    const messages = unsupportedParts(
      [
        Message.tool(
          ToolResultPart.make({
            id: "call_1",
            name: "docs_read",
            result: {
              type: "content",
              value: [
                { type: "file", uri: "data:IMAGE/PNG;base64,aGVsbG8=", mime: "IMAGE/PNG", name: "chart.png" },
                {
                  type: "file",
                  uri: "data:application/pdf;name=Report.PDF;base64,JVBERg==",
                  mime: "application/pdf;name=Report.PDF",
                  name: "Report.PDF",
                },
              ],
            },
          }),
        ),
      ],
      capabilities(["text"]),
    )

    expect(messages[0]?.content[0]).toMatchObject({
      result: {
        type: "content",
        value: [
          {
            type: "text",
            text: 'ERROR: Cannot read "chart.png" (this model does not support image input). Inform the user.',
          },
          {
            type: "text",
            text: 'ERROR: Cannot read "Report.PDF" (this model does not support pdf input). Inform the user.',
          },
        ],
      },
    })
  })

  test("replaces images xAI cannot decode and keeps png, jpeg and webp", () => {
    const image = (mime: string, name: string) => ({
      type: "media" as const,
      media: Media.base64("aGVsbG8=", mime),
      filename: name,
    })
    const user = [image("image/png", "a.png"), image("image/jpeg", "b.jpg"), image("image/webp", "c.webp")]
    const messages = [
      Message.user([...user, image("image/gif", "d.gif")]),
      Message.tool(
        ToolResultPart.make({
          id: "call_1",
          name: "read",
          result: {
            type: "content",
            value: [
              { type: "text", text: "Image read successfully" },
              { type: "file", uri: "data:image/gif;base64,R0lGODlh", mime: "image/gif", name: "e.gif" },
            ],
          },
        }),
      ),
    ]
    const result = unsupportedParts(messages, capabilities(["text", "image"]), "xai")

    expect(result[0]?.content).toEqual([
      ...user,
      TextPart.make('ERROR: Cannot read "d.gif" (this model does not support image/gif input). Inform the user.'),
    ])
    expect(result[1]?.content[0]).toMatchObject({
      type: "tool-result",
      result: {
        type: "content",
        value: [
          { type: "text", text: "Image read successfully" },
          {
            type: "text",
            text: 'ERROR: Cannot read "e.gif" (this model does not support image/gif input). Inform the user.',
          },
        ],
      },
    })
    expect(unsupportedParts(messages, capabilities(["text", "image"]), "openai")).toEqual(messages)
  })

  test("replaces PDFs that need a password and keeps permissions-only ones", async () => {
    const pdf = async (name: string) =>
      Buffer.from(await Bun.file(path.join(import.meta.dir, "fixtures/pdf", `${name}.pdf`)).bytes()).toString("base64")
    const owner = {
      type: "media" as const,
      media: Media.base64(await pdf("owner-rc4"), "application/pdf"),
      filename: "terms.pdf",
    }
    const result = unsupportedParts(
      [
        Message.user([
          { type: "media", media: Media.base64(await pdf("user-rc4"), "application/pdf"), filename: "statement.pdf" },
          owner,
        ]),
        Message.tool(
          ToolResultPart.make({
            id: "call_1",
            name: "read",
            result: {
              type: "content",
              value: [
                {
                  type: "file",
                  uri: `data:application/pdf;base64,${await pdf("user-aes256")}`,
                  mime: "application/pdf",
                  name: "payslip.pdf",
                },
              ],
            },
          }),
        ),
      ],
      capabilities(["text", "pdf"]),
    )

    expect(result[0]?.content).toEqual([
      TextPart.make(
        'ERROR: Cannot read "statement.pdf" (the PDF is password protected). Inform the user and ask for a copy without a password.',
      ),
      owner,
    ])
    expect(result[1]?.content[0]).toMatchObject({
      result: {
        type: "content",
        value: [
          {
            type: "text",
            text: 'ERROR: Cannot read "payslip.pdf" (the PDF is password protected). Inform the user and ask for a copy without a password.',
          },
        ],
      },
    })
  })
  test("returns the same messages when nothing is unsupported", () => {
    const messages = [
      Message.user([TextPart.make("hi"), { type: "media", media: Media.base64("aGVsbG8=", "image/png") }]),
      Message.assistant("hello"),
      Message.tool(
        ToolResultPart.make({
          id: "call_1",
          name: "read",
          result: {
            type: "content",
            value: [{ type: "file", uri: "data:image/png;base64,aGVsbG8=", mime: "image/png", name: "logo.png" }],
          },
        }),
      ),
    ]
    const result = unsupportedParts(messages, capabilities(["text", "image"]))
    expect(result).toHaveLength(messages.length)
    result.forEach((message, index) => expect(message).toBe(messages[index]))
  })

  test("rebuilds only messages with unsupported media", () => {
    const text = Message.user("plain")
    const supported = Message.tool(
      ToolResultPart.make({
        id: "call_1",
        name: "read",
        result: { type: "content", value: [{ type: "text", text: "no files" }] },
      }),
    )
    const tool = ToolResultPart.make({
      id: "call_2",
      name: "read",
      result: {
        type: "content",
        value: [
          { type: "text", text: "Read" },
          { type: "file", uri: "data:application/pdf;base64,JVBERg==", mime: "application/pdf" },
        ],
      },
    })
    const untouched = ToolResultPart.make({ id: "call_3", name: "read", result: "done" })
    const unsupported = Message.make({ role: "tool", content: [tool, untouched] })
    const result = unsupportedParts([text, supported, unsupported], capabilities(["text"]))

    expect(result[0]).toBe(text)
    expect(result[1]).toBe(supported)
    expect(result[2]).not.toBe(unsupported)
    expect(result[2]).toBeInstanceOf(ToolMessage)
    expect(result[2]?.content[1]).toEqual(untouched)
    expect(result[2]?.content[0]).toMatchObject({
      type: "tool-result",
      result: {
        type: "content",
        value: [
          { type: "text", text: "Read" },
          { type: "text", text: "ERROR: Cannot read pdf (this model does not support pdf input). Inform the user." },
        ],
      },
    })
    expect(tool.result).toMatchObject({
      type: "content",
      value: [
        { type: "text", text: "Read" },
        { type: "file", mime: "application/pdf" },
      ],
    })
  })

  test("repairs mismatched image MIME from magic bytes and rejects empty, invalid base64, or unsupported formats", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]).toString("base64")
    const gif = Buffer.from("GIF89a").toString("base64")
    const pdf = Buffer.from("%PDF-1.7").toString("base64")
    const accepts = capabilities(["text", "image"])

    const messages = [
      Message.user([
        { type: "media", media: Media.base64(jpeg, "image/png"), filename: "photo.png" },
        { type: "media", media: Media.base64(gif, "image/png"), filename: "anim.png" },
        { type: "media", media: Media.base64("", "image/png"), filename: "empty.png" },
        { type: "media", media: Media.base64("not!valid!b64", "image/png"), filename: "bad.png" },
      ]),
      Message.tool(
        ToolResultPart.make({
          id: "call_1",
          name: "mcp_screenshot",
          result: {
            type: "content",
            value: [
              { type: "file", uri: `data:image/png;base64,${jpeg}`, mime: "image/png", name: "shot.png" },
              { type: "file", uri: `data:image/png;base64,${pdf}`, mime: "image/png", name: "fake.png" },
            ],
          },
        }),
      ),
    ]

    // Valid BMP stays intact on models that accept image/bmp.
    const bmp = Buffer.alloc(18)
    bmp.set([0x42, 0x4d], 0)
    bmp.writeUInt32LE(54, 10)
    bmp.writeUInt32LE(40, 14)
    const bmpMsg = [
      Message.user({ type: "media", media: Media.base64(bmp.toString("base64"), "image/bmp"), filename: "ok.bmp" }),
    ]
    expect(unsupportedParts(bmpMsg, capabilities(["text", "image/bmp"]))[0]).toBe(bmpMsg[0])

    const result = unsupportedParts(messages, accepts, "xai")
    expect(result[0]?.content).toMatchObject([
      { type: "media", filename: "photo.png", media: { mediaType: "image/jpeg" } },
      TextPart.make('ERROR: Cannot read "anim.png" (this model does not support image/gif input). Inform the user.'),
      TextPart.make('ERROR: Cannot read "empty.png" (the image data is empty or not valid base64). Inform the user.'),
      TextPart.make('ERROR: Cannot read "bad.png" (the image data is empty or not valid base64). Inform the user.'),
    ])
    expect(result[1]?.content[0]).toMatchObject({
      type: "tool-result",
      result: {
        type: "content",
        value: [
          { type: "file", mime: "image/jpeg", uri: `data:image/jpeg;base64,${jpeg}`, name: "shot.png" },
          {
            type: "text",
            text: 'ERROR: Cannot read "fake.png" (unsupported image format: application/pdf). Inform the user.',
          },
        ],
      },
    })
  })
})

describe("SessionModelRequest.unsupportedParts audio and video", () => {
  test("refuses audio and video on protocols that cannot carry them, even when the model lists them", () => {
    const messages = [
      Message.user([
        { type: "media", media: Media.base64("AAAA", "audio/wav"), filename: "clip.wav" },
        { type: "media", media: Media.base64("AAAA", "video/mp4"), filename: "clip.mp4" },
      ]),
    ]
    const accepts = capabilities(["text", "audio", "video"])

    expect(unsupportedParts(messages, accepts, "google", "generate-content")).toEqual(messages)
    expect(unsupportedParts(messages, accepts, "openrouter", "chat-completions")[0]?.content).toEqual([
      TextPart.make('ERROR: Cannot read "clip.wav" (this model does not support audio input). Inform the user.'),
      TextPart.make('ERROR: Cannot read "clip.mp4" (this model does not support video input). Inform the user.'),
    ])
  })
})

describe("SessionModelRequest.boundMedia", () => {
  test("preserves images below the trigger", () => {
    const messages = [Message.user({ type: "media", media: Media.base64("aGVsbG8=", "image/png") })]
    expect(boundMedia(messages)).toBe(messages)
  })

  test("replaces oldest images until the retained payload reaches the target", () => {
    const image = "a".repeat(9 * 1024 * 1024)
    const text = Message.user("plain")
    const third = Message.user({ type: "media", media: Media.base64(image, "image/png"), filename: "third.png" })
    const messages = [
      Message.user({ type: "media", media: Media.base64(image, "image/png"), filename: "first.png" }),
      text,
      Message.user({ type: "media", media: Media.base64(image, "image/png"), filename: "second.png" }),
      third,
    ]
    const result = boundMedia(messages)

    expect(result[0]).toBeInstanceOf(UserMessage)
    expect(result[0]?.content).toEqual([{ type: "text", text: expect.stringContaining("image was removed") }])
    expect(result[1]).toBe(text)
    expect(result[2]).not.toBe(messages[2])
    expect(result[2]?.content[0]).toMatchObject({ type: "text" })
    expect(result[3]).toBe(third)
  })

  test("keeps the replaced prefix stable as new images arrive, so the prompt cache survives", () => {
    const image = (name: string) =>
      Message.user({ type: "media", media: Media.base64("a".repeat(3 * 1024 * 1024), "image/png"), filename: name })
    const removed = (messages: ReturnType<typeof boundMedia>) =>
      messages.filter((message) => message.content[0]?.type === "text").length
    const history = Array.from({ length: 9 }, (_, i) => image(`${i}.png`))

    // 27 MiB passes the 25 MiB trigger: the oldest four go, leaving 15 MiB.
    expect(removed(boundMedia(history))).toBe(4)
    // Each later image used to move the cut by one; now the cut holds until the kept payload passes the trigger again.
    expect(removed(boundMedia([...history, image("9.png")]))).toBe(4)
    expect(removed(boundMedia([...history, image("9.png"), image("10.png"), image("11.png")]))).toBe(4)
    expect(removed(boundMedia([...history, ...Array.from({ length: 4 }, (_, i) => image(`${9 + i}.png`))]))).toBe(8)
  })

  test("keeps the newest audio and video and asks the model to read older ones again", () => {
    const clip = (name: string, mime: string) =>
      Message.tool(
        ToolResultPart.make({
          id: name,
          name: "read",
          result: { type: "content", value: [{ type: "file", uri: `data:${mime};base64,AAAA`, mime, name }] },
        }),
      )
    const image = Message.user({ type: "media", media: Media.base64("aGVsbG8=", "image/png"), filename: "logo.png" })
    const history = [clip("a.wav", "audio/wav"), image, clip("b.mp4", "video/mp4"), clip("c.wav", "audio/wav")]

    expect(boundMedia([...history, clip("d.mp4", "video/mp4")])).toEqual([...history, clip("d.mp4", "video/mp4")])
    const result = boundMedia([...history, clip("d.mp4", "video/mp4"), clip("e.wav", "audio/wav")])
    expect(result[1]).toBe(image)
    expect(result.flatMap((message): ReadonlyArray<unknown> => message.content)).toMatchObject([
      { result: { value: [{ type: "text", text: expect.stringContaining("This audio was removed") }] } },
      { type: "media" },
      { result: { value: [{ type: "text", text: expect.stringContaining("read b.mp4 again") }] } },
      { result: { value: [{ type: "text", text: expect.stringContaining("read c.wav again") }] } },
      { result: { value: [{ type: "file", name: "d.mp4" }] } },
      { result: { value: [{ type: "file", name: "e.wav" }] } },
    ])
  })

  test("replaces images nested in tool results", () => {
    const image = "a".repeat(13 * 1024 * 1024)
    const result = boundMedia([
      Message.tool(
        ToolResultPart.make({
          id: "call_1",
          name: "read",
          result: {
            type: "content",
            value: [
              { type: "file", uri: `data:image/png;base64,${image}`, mime: "image/png", name: "first.png" },
              { type: "file", uri: `data:image/png;base64,${image}`, mime: "image/png", name: "second.png" },
            ],
          },
        }),
      ),
    ])

    expect(result[0]?.content[0]).toMatchObject({
      type: "tool-result",
      result: {
        type: "content",
        value: [{ type: "text" }, { type: "file", name: "second.png" }],
      },
    })
  })
})
