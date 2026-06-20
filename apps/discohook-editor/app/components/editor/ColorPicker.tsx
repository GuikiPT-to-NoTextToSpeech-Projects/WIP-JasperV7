import { useEffect, useState, type ChangeEvent } from "react";
import type { TFunction } from "~/types/i18next";
import { Button } from "../Button";

export interface Color {
  r: number;
  g: number;
  b: number;
  a?: number;
}

const presetColors = [
  "#1ABC9C",
  "#2ECC71",
  "#3498DB",
  "#9B59B6",
  "#E91E63",
  "#F1C40F",
  "#E67E22",
  "#E74C3C",
  "#95A5A6",
  "#607D8B",
  "#37373D",
  "#FFFFFF",
];

export const ColorPicker = ({
  t,
  color,
  onChange,
  onReset,
}: {
  t?: TFunction;
  color?: Color;
  onChange?: (color: { hex: string; rgb: Color; source: "hex" }) => void;
  onReset?: () => void;
}) => {
  const currentHex = color ? rgbToHex(color) : "#5865F2";
  const [hexInput, setHexInput] = useState(currentHex);

  useEffect(() => {
    setHexInput(currentHex);
  }, [currentHex]);

  const emitColor = (hex: string) => {
    const normalizedHex = normalizeHex(hex);
    if (!normalizedHex) return;

    setHexInput(normalizedHex);
    onChange?.({ hex: normalizedHex, rgb: hexToRgb(normalizedHex), source: "hex" });
  };

  const handleHexInput = (event: ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.currentTarget.value;
    setHexInput(nextValue);

    const normalizedHex = normalizeHex(nextValue);
    if (normalizedHex) {
      onChange?.({ hex: normalizedHex, rgb: hexToRgb(normalizedHex), source: "hex" });
    }
  };

  return (
    <div className="w-[232px] rounded-lg border border-gray-200 bg-gray-50 p-3 text-gray-900 shadow-md dark:border-gray-700 dark:bg-gray-700 dark:text-primary-230">
      <div className="flex items-end gap-2">
        <input
          aria-label={t ? t("sidebarColor") : "Color"}
          className="h-10 w-12 cursor-pointer rounded-md border border-gray-300 bg-transparent p-1 dark:border-gray-600"
          type="color"
          value={currentHex}
          onChange={(event) => emitColor(event.currentTarget.value)}
        />
        <label className="min-w-0 flex-1 text-xs font-semibold uppercase text-gray-500 dark:text-gray-300">
          Hex
          <input
            className="mt-1 h-10 w-full rounded-md border border-gray-300 bg-white px-2 text-sm font-semibold text-gray-900 outline-none transition focus:border-primary-400 dark:border-gray-600 dark:bg-[#333338] dark:text-primary-230"
            inputMode="text"
            spellCheck={false}
            value={hexInput}
            onChange={handleHexInput}
            onBlur={() => setHexInput(currentHex)}
          />
        </label>
      </div>
      <div className="mt-3 grid grid-cols-6 gap-2">
        {presetColors.map((presetColor) => {
          const selected = presetColor.toLowerCase() === currentHex.toLowerCase();
          return (
            <button
              key={presetColor}
              aria-label={presetColor}
              className="h-7 rounded-md border border-gray-300 shadow-sm transition hover:scale-105 focus:outline-none focus:ring-2 focus:ring-primary-400 dark:border-gray-600"
              style={{
                backgroundColor: presetColor,
                boxShadow: selected ? "0 0 0 2px currentColor" : undefined,
              }}
              type="button"
              onClick={() => emitColor(presetColor)}
            />
          );
        })}
      </div>
      {!!onReset && (
        <div className="mt-3 flex">
          <div className="ml-auto flex gap-2">
            <Button onClick={onReset}>{t ? t("reset") : "Reset"}</Button>
          </div>
        </div>
      )}
    </div>
  );
};

const normalizeHex = (value: string) => {
  let raw = value.trim().replace(/^#/, "");
  if (/^[\da-f]{3}$/i.test(raw)) {
    raw = raw
      .split("")
      .map((channel) => channel + channel)
      .join("");
  }

  if (!/^[\da-f]{6}$/i.test(raw)) return null;
  return `#${raw.toUpperCase()}`;
};

const hexToRgb = (hex: string): Color => {
  const decimal = Number.parseInt(hex.replace(/^#/, ""), 16);
  return decimalToRgb(decimal);
};

const rgbToHex = (rgb: Color) =>
  `#${[rgb.r, rgb.g, rgb.b]
    .map((channel) => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, "0"))
    .join("")}`.toUpperCase();

export const rgbToDecimal = (rgb: { r: number; g: number; b: number }) =>
  (Math.max(0, Math.min(255, Math.round(rgb.r))) << 16) +
  (Math.max(0, Math.min(255, Math.round(rgb.g))) << 8) +
  Math.max(0, Math.min(255, Math.round(rgb.b)));

export const decimalToRgb = (decimal: number): Color => ({
  r: (decimal & 0xff0000) >> 16,
  g: (decimal & 0x00ff00) >> 8,
  b: decimal & 0x0000ff,
  a: 1,
});

export const decimalToHex = (decimal: number) =>
  `#${Math.max(0, Math.min(0xffffff, Math.round(decimal))).toString(16).padStart(6, "0")}`;
