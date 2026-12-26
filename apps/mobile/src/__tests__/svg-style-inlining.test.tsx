import { type ReactElement, type ReactNode } from "react";
import { Circle, Rect, parse } from "react-native-svg";
import { inlineStyles } from "react-native-svg/css";

// react-native-svg inlines the `<style>` rules of an SVG through css-select (whose domutils and css-what are held at
// their patched floors by scripts/lockfile-floor.test.mjs): a major bump of that chain must not change what is selected.
const xml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">
  <style>g#marks > .dot { fill: #ff0000 } .box { stroke: #0000ff }</style>
  <g id="marks"><circle class="dot" cx="2" cy="2" r="1"/><rect class="box" width="2" height="2"/></g>
  <circle class="dot" cx="8" cy="8" r="1"/>
</svg>`;

const elementsOf = (node: ReactNode): ReactElement<Record<string, unknown>>[] => {
  if (!node || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap(elementsOf);
  const element = node as ReactElement<{ children?: ReactNode }>;
  return [element as ReactElement<Record<string, unknown>>, ...elementsOf(element.props?.children)];
};

test("a style rule reaches exactly the nodes its selector matches", () => {
  const all = elementsOf(parse(xml, inlineStyles)?.children);
  const circles = all.filter((element) => element.type === Circle);
  const rect = all.find((element) => element.type === Rect);
  expect(circles).toHaveLength(2);
  // `g#marks > .dot` selects only the circle inside the group; the outer circle keeps no style.
  expect(circles.map((element) => element.props.style)).toEqual([{ fill: "#ff0000" }, undefined]);
  expect(rect?.props.style).toEqual({ stroke: "#0000ff" });
});
