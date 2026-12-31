/**
 * [Micro-Craft #8] Print-Press Corner Crop Marks (`L`-ticks).
 * Renders ultra-subtle 6px 1px-hairline archival registration marks around
 * featured lead photographs and the 3D Bangladesh Relief Map frame.
 */
export function CropMarks({ className = '', offset = '-inset-1.5' }) {
  return (
    <span
      aria-hidden="true"
      data-crop-marks
      className={`pointer-events-none absolute ${offset} z-20 select-none opacity-25 ${className}`}
    >
      <span className="absolute top-0 left-0 h-1.5 w-1.5 border-t border-l border-current" />
      <span className="absolute top-0 right-0 h-1.5 w-1.5 border-t border-r border-current" />
      <span className="absolute bottom-0 left-0 h-1.5 w-1.5 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-1.5 w-1.5 border-b border-r border-current" />
    </span>
  );
}
