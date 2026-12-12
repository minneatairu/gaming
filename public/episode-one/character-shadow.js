export function characterShadow(angle) {
    const stepX = Math.cos(angle) * 1.35;
    const stepY = Math.sin(angle) * 1.35;
    const layers = Array.from({ length: 40 }, (_, index) => {
        const depth = index + 1;
        return `${(depth * stepX).toFixed(1)}px ${(depth * stepY).toFixed(1)}px 0 #ff2a8d`;
    });
    layers.push(`${(50 * stepX).toFixed(1)}px ${(50 * stepY).toFixed(1)}px 60px rgba(0, 0, 0, 0.8)`);
    return layers.join(', ');
}
