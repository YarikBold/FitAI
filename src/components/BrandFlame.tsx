// Keep the first-paint SVG as the single source of artwork. Each instance
// animates independently when the hidden launch screen is paused.
function mountFlame(svg: SVGSVGElement | null) {
  if (!svg) return;
  const art = document.getElementById('fitai-flame')?.cloneNode(true) as SVGGElement | undefined;
  if (!art) return;
  art.removeAttribute('id');
  svg.replaceChildren(art);
}

export function BrandFlame() {
  return (
    <svg
      ref={mountFlame}
      className="fit-flame-art"
      viewBox="19 0 90 114"
      width="1em"
      height="1.267em"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
    />
  );
}
