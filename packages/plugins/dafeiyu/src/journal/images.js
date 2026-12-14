import { HuntArt } from "../art/field.js"

let art, artKey
export function artFor(target, version) {
  const key = target + "/" + (version >= 4)
  if (artKey !== key) {
    art = new HuntArt(target, version >= 4)
    artKey = key
  }
  return art
}
