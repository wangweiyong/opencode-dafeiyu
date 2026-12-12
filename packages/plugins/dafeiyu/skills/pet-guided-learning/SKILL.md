---
name: pet-guided-learning
description: Teach a complex mechanism visually, one requested step at a time in the desktop pet. Use for guided practice and explanations with dependent concepts. Handle quick facts, translations, actions and temporary side questions directly.
---

Teach in the learner's language. Start with one relationship the learner needs to understand their question. Every lesson step has one short explanation and one visible, model-authored teaching diagram.

## What to send

Put `[[pet:first]] A short title` on the first line of a new topic, `[[pet:step]] A short title` when continuing, and `[[pet:last]] A short title` on the final step. Follow with a few sentences and a fenced `svg` block containing a complete SVG. The pet draws this block in the learning page. Write the diagram itself directly in the answer. It needs no file, tool call or image service.

Choose a drawing that explains the actual mechanism. A cache can be a shelf inside a browser. A queue can have a finite number of occupied and empty slots. Use spatial relationships, direction, scale or containment to show the idea. Give real terms a short plain-language explanation beside the thing they name. Use the accent color to identify the single change this step introduces.

Give the SVG a viewBox such as `0 0 640 300`, a meaningful `<title>` and a `<desc>` describing the relationship for a reader who cannot see it. Use SVG shapes, paths, arrows, text and tspan with presentation attributes. Use theme colors such as `var(--ink)` for text, `var(--sheet)` for objects, `var(--rule)` for boundaries, `var(--accent)` for action, and `var(--marker)` for the focal change. Size labels around 18 units, allow room for Chinese characters and keep the drawing within its bounds. For an arrow, define a marker in defs or draw its head as a polygon. Use local shapes and text only.

For two or three moments **within this one step**, optionally group new objects with `<g data-step="2">` to reveal them from frame 2 onward, or `data-step="2-2"` for just that frame. Place its nearby explanation in `<g data-say="2">`. The learner can flip these frames locally. A single static diagram is sufficient for one relationship.

Stop after the current step. When the learner requests the next one, reuse the same objects, positions and visual vocabulary, draw the full scene as it looks now, and highlight the new change. Do not generate future lesson steps in advance. Answer a checkpoint or correction before introducing the next concept. Resume ordinary chat for an independent simple question.
