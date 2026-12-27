import { expect, it } from "vitest";
import { instant } from "./instant";
import { searchTools } from "./search";
import { tools } from "./registry";
import en from "../../../messages/en.json";

it("offers local answers and preserves conversion direction", () => {
  expect(instant("5 ft to cm", "en")).toEqual({
    id: "length-converter",
    answer: "152.4 cm",
    params: "uf=ft&ut=cm&uv=5",
  });
  expect(instant("kg to lb", "en")?.id).toBe("mass-converter");
  expect(instant("10 usd to eur", "en")?.params).toBe("uf=USD&ut=EUR&uv=10");
  expect(instant("2*(3+4)", "en")?.answer).toBe("14");
  expect(instant("compress photo to 500 KB", "en")?.params).toBe("kib=500");
  expect(instant("1/0", "en")).toBeUndefined();
  expect(instant("1+2abc", "en")).toBeUndefined();
});
it("prioritizes the requested file operation", () => {
  const docs = tools.map(({ id, category }) => ({
    ...en.tools[id],
    id,
    item: id,
    category: en.categories[category],
  }));
  expect(searchTools(docs, "jpg to pdf")[0]).toBe("images-to-pdf");
  expect(searchTools(docs, "pdf to jpg")[0]).toBe("pdf-to-images");
  expect(searchTools(docs, "mp4 to mp3")[0]).toBe("video-extract-audio");
  expect(searchTools(docs, "remove location from photo")[0]).toBe("image-metadata");
});
