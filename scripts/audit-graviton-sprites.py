"""Read-only frame/anchor measurement for the generated Graviton draft sheets."""
import json
from pathlib import Path
from statistics import median
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


def audit(name, columns, standing):
    path = ROOT / 'public' / 'assets' / f'{name}.png'
    image = Image.open(path)
    alpha = image.getchannel('A')
    mask = alpha.point(lambda value: 255 if value > 100 else 0)
    frames, measurements, flags = {}, [], []
    for row, direction in enumerate(['right', 'left', 'front', 'back']):
        cells = []
        for column in range(columns):
            cell = (round(column * image.width / columns), round(row * image.height / 4),
                    round((column + 1) * image.width / columns), round((row + 1) * image.height / 4))
            bounds = mask.crop(cell).getbbox()
            if bounds is None:
                raise ValueError(f'{name}: empty {direction} frame {column}')
            bounds = tuple(value + cell[i % 2] for i, value in enumerate(bounds))
            if bounds[0] <= cell[0] or bounds[1] <= cell[1] or bounds[2] >= cell[2] or bounds[3] >= cell[3]:
                flags.append(f'{direction}:{column}: touches cell boundary')
            cells.append((cell, bounds))
        baseline = median(cells[i][1][3] for i in standing)
        measurements.extend(cells[i][1][3] - cells[i][1][1] for i in standing)
        frames[direction] = []
        for cell, bounds in cells:
            left, top = max(cell[0], bounds[0] - 2), max(cell[1], bounds[1] - 2)
            right, bottom = min(cell[2], bounds[2] + 2), min(cell[3], bounds[3] + 2)
            frames[direction].append(dict(x=left, y=top, width=right-left, height=bottom-top,
                groundX=((cell[0]+cell[2])/2-left)/(right-left),
                groundY=(bottom-baseline)/(bottom-top)))
    result = dict(image=path.relative_to(ROOT).as_posix(), source=path.relative_to(ROOT).as_posix(), width=image.width, height=image.height,
                  columns=columns, rows=4, alphaThreshold=100, pixelsPerUnit=median(measurements)/2.0,
                  status='AI-generated pixel-style draft; not a native 96x96 pixel atlas',
                  flags=flags, frames=frames)
    output = ROOT / 'art' / f'{name}.audit.json'
    output.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    print(f'{name}: {columns*4} frames, {image.size}, {len(flags)} boundary flags')
    if flags:
        raise ValueError('; '.join(flags))


audit('graviton-movement-v2', 9, [0, 1, 2, 3, 4, 5])
audit('graviton-combat-v1', 6, [0, 1, 2, 3])
