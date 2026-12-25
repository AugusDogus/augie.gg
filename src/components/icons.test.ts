import { expect, test } from "bun:test";
import * as Phosphor from "@phosphor-icons/react/ssr";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as Icons from "./icons";

/** Every icon the site shows, and the Phosphor icon and weight it is. */
const PAIRS = [
  [Icons.ArrowSquareOutIcon, Phosphor.ArrowSquareOutIcon, "regular"],
  [Icons.ArrowUpRightIcon, Phosphor.ArrowUpRightIcon, "regular"],
  [Icons.CaretDownIcon, Phosphor.CaretDownIcon, "regular"],
  [Icons.CaretLeftIcon, Phosphor.CaretLeftIcon, "regular"],
  [Icons.CaretRightIcon, Phosphor.CaretRightIcon, "regular"],
  [Icons.CheckIcon, Phosphor.CheckIcon, "regular"],
  [Icons.CheckBoldIcon, Phosphor.CheckIcon, "bold"],
  [Icons.CopyIcon, Phosphor.CopyIcon, "regular"],
  [Icons.CornersInIcon, Phosphor.CornersInIcon, "regular"],
  [Icons.CornersOutIcon, Phosphor.CornersOutIcon, "regular"],
  [Icons.EnvelopeSimpleIcon, Phosphor.EnvelopeSimpleIcon, "regular"],
  [Icons.ExportIcon, Phosphor.ExportIcon, "regular"],
  [Icons.FilePdfIcon, Phosphor.FilePdfIcon, "regular"],
  [Icons.FileTextIcon, Phosphor.FileTextIcon, "regular"],
  [Icons.GithubLogoIcon, Phosphor.GithubLogoIcon, "regular"],
  [Icons.GitMergeIcon, Phosphor.GitMergeIcon, "regular"],
  [Icons.LinkIcon, Phosphor.LinkIcon, "regular"],
  [Icons.LockSimpleIcon, Phosphor.LockSimpleIcon, "regular"],
  [Icons.MagnifyingGlassIcon, Phosphor.MagnifyingGlassIcon, "regular"],
  [Icons.PauseIcon, Phosphor.PauseIcon, "regular"],
  [Icons.PauseFillIcon, Phosphor.PauseIcon, "fill"],
  [Icons.PlayIcon, Phosphor.PlayIcon, "regular"],
  [Icons.PlayFillIcon, Phosphor.PlayIcon, "fill"],
  [Icons.XIcon, Phosphor.XIcon, "regular"],
] as const;

test("every icon draws exactly what Phosphor draws", () => {
  expect(Object.keys(Icons).length).toBe(PAIRS.length);
  for (const [Icon, Source, weight] of PAIRS)
    expect(renderToStaticMarkup(createElement(Icon))).toBe(
      renderToStaticMarkup(createElement(Source, { weight })),
    );
});
