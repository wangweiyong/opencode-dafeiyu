import { presets } from "../../hunt/catalog.js"

export const newCamp = () => ({
  shards: 0,
  loadout: [...presets[0].kit],
  cleared: [],
  target: 0,
  active: null,
  materials: {},
  clothes: ["maid"],
  outfit: "maid",
  collected: [],
})
