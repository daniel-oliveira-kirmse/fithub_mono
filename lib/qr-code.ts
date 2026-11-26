// Gerador puro de QR Code ISO/IEC 18004 (Modo Byte, Nível L, Versões 1-40)
// 100% client/server-side em TypeScript sem dependências externas ou requisições de rede.

const EC_CODEWORDS_PER_BLOCK_L = [
  0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28,
  28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
  30, 30,
];

const NUM_ERROR_CORRECTION_BLOCKS_L = [
  0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10,
  12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25,
];

function getAlignmentPatternPositions(version: number): number[] {
  if (version === 1) return [];
  const numAlign = Math.floor(version / 7) + 2;
  const step =
    version === 32
      ? 26
      : Math.ceil((version * 4 + 4) / (numAlign * 2 - 2)) * 2;
  const result = [6];
  for (let pos = version * 4 + 10; result.length < numAlign; pos -= step) {
    result.splice(1, 0, pos);
  }
  return result;
}

function getRawDataModules(version: number): number {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const numAlign = Math.floor(version / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (version >= 7) {
      result -= 36;
    }
  }
  return result;
}

function getNumDataCodewordsL(version: number): number {
  const totalCodewords = Math.floor(getRawDataModules(version) / 8);
  return (
    totalCodewords -
    EC_CODEWORDS_PER_BLOCK_L[version] * NUM_ERROR_CORRECTION_BLOCKS_L[version]
  );
}

function gfMultiply(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i -= 1) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}

function reedSolomonComputeDivisor(degree: number): Uint8Array {
  const result = new Uint8Array(degree);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i += 1) {
    for (let j = 0; j < degree; j += 1) {
      result[j] = gfMultiply(result[j], root);
      if (j + 1 < degree) {
        result[j] ^= result[j + 1];
      }
    }
    root = gfMultiply(root, 0x02);
  }
  return result;
}

function reedSolomonComputeRemainder(
  data: Uint8Array,
  divisor: Uint8Array
): Uint8Array {
  const result = new Uint8Array(divisor.length);
  for (let i = 0; i < data.length; i += 1) {
    const factor = data[i] ^ result[0];
    result.copyWithin(0, 1);
    result[divisor.length - 1] = 0;
    for (let j = 0; j < divisor.length; j += 1) {
      result[j] ^= gfMultiply(divisor[j], factor);
    }
  }
  return result;
}

function appendBits(val: number, len: number, bb: number[]) {
  for (let i = len - 1; i >= 0; i -= 1) {
    bb.push((val >>> i) & 1);
  }
}

function getBit(x: number, i: number): boolean {
  return ((x >>> i) & 1) !== 0;
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);

  let version = 1;
  for (; version <= 40; version += 1) {
    const charCountBits = version <= 9 ? 8 : 16;
    const capacityBits = getNumDataCodewordsL(version) * 8;
    if (4 + charCountBits + bytes.length * 8 <= capacityBits) {
      break;
    }
  }
  if (version > 40) {
    throw new Error('Conteúdo excede a capacidade máxima do QR Code.');
  }

  const dataCapacityBits = getNumDataCodewordsL(version) * 8;
  const bb: number[] = [];
  // Modo Byte = 0100
  appendBits(0b0100, 4, bb);
  appendBits(bytes.length, version <= 9 ? 8 : 16, bb);
  for (let i = 0; i < bytes.length; i += 1) {
    appendBits(bytes[i], 8, bb);
  }
  appendBits(0, Math.min(4, dataCapacityBits - bb.length), bb);
  appendBits(0, (8 - (bb.length % 8)) % 8, bb);

  for (
    let padByte = 0xec;
    bb.length < dataCapacityBits;
    padByte ^= 0xec ^ 0x11
  ) {
    appendBits(padByte, 8, bb);
  }

  const dataCodewords = new Uint8Array(bb.length / 8);
  for (let i = 0; i < bb.length; i += 1) {
    dataCodewords[i >>> 3] |= bb[i] << (7 - (i & 7));
  }

  // Blocos Reed-Solomon + Interleaving
  const numBlocks = NUM_ERROR_CORRECTION_BLOCKS_L[version];
  const blockEcLen = EC_CODEWORDS_PER_BLOCK_L[version];
  const rawCodewords = Math.floor(getRawDataModules(version) / 8);
  const numShortBlocks = numBlocks - (rawCodewords % numBlocks);
  const shortBlockLen = Math.floor(rawCodewords / numBlocks);

  const blocks: Uint8Array[] = [];
  const rsDiv = reedSolomonComputeDivisor(blockEcLen);

  for (let i = 0, k = 0; i < numBlocks; i += 1) {
    const datLen =
      shortBlockLen - blockEcLen + (i < numShortBlocks ? 0 : 1);
    const dat = dataCodewords.subarray(k, k + datLen);
    k += datLen;
    const ecc = reedSolomonComputeRemainder(dat, rsDiv);
    const block = new Uint8Array(datLen + blockEcLen);
    block.set(dat, 0);
    block.set(ecc, datLen);
    blocks.push(block);
  }

  const allCodewords = new Uint8Array(rawCodewords);
  let idx = 0;
  const maxBlockLen = shortBlockLen + 1;
  for (let i = 0; i < maxBlockLen - blockEcLen; i += 1) {
    for (let j = 0; j < blocks.length; j += 1) {
      const datLen = blocks[j].length - blockEcLen;
      if (i < datLen) {
        allCodewords[idx] = blocks[j][i];
        idx += 1;
      }
    }
  }
  for (let i = 0; i < blockEcLen; i += 1) {
    for (let j = 0; j < blocks.length; j += 1) {
      const datLen = blocks[j].length - blockEcLen;
      allCodewords[idx] = blocks[j][datLen + i];
      idx += 1;
    }
  }

  // Construção da matriz
  const size = version * 4 + 17;
  const modules: boolean[][] = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false)
  );
  const isFunction: boolean[][] = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false)
  );

  const setFunctionModule = (x: number, y: number, isDark: boolean) => {
    modules[y][x] = isDark;
    isFunction[y][x] = true;
  };

  const drawFinderPattern = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -4; dx <= 4; dx += 1) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        const xx = cx + dx;
        const yy = cy + dy;
        if (xx >= 0 && xx < size && yy >= 0 && yy < size) {
          setFunctionModule(xx, yy, dist !== 2 && dist !== 4);
        }
      }
    }
  };

  const drawAlignmentPattern = (cx: number, cy: number) => {
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        setFunctionModule(
          cx + dx,
          cy + dy,
          Math.max(Math.abs(dx), Math.abs(dy)) !== 1
        );
      }
    }
  };

  // Timing patterns
  for (let i = 0; i < size; i += 1) {
    setFunctionModule(6, i, i % 2 === 0);
    setFunctionModule(i, 6, i % 2 === 0);
  }

  // Finder patterns
  drawFinderPattern(3, 3);
  drawFinderPattern(size - 4, 3);
  drawFinderPattern(3, size - 4);

  // Alignment patterns
  const alignPatPos = getAlignmentPatternPositions(version);
  const numAlign = alignPatPos.length;
  for (let i = 0; i < numAlign; i += 1) {
    for (let j = 0; j < numAlign; j += 1) {
      if (
        !(
          (i === 0 && j === 0) ||
          (i === 0 && j === numAlign - 1) ||
          (i === numAlign - 1 && j === 0)
        )
      ) {
        drawAlignmentPattern(alignPatPos[i], alignPatPos[j]);
      }
    }
  }

  const drawFormatBits = (mask: number) => {
    // Nível L = 01
    const data = (0b01 << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i += 1) {
      rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    }
    const bits = ((data << 10) | rem) ^ 0x5412;

    for (let i = 0; i <= 5; i += 1) setFunctionModule(8, i, getBit(bits, i));
    setFunctionModule(8, 7, getBit(bits, 6));
    setFunctionModule(8, 8, getBit(bits, 7));
    setFunctionModule(7, 8, getBit(bits, 8));
    for (let i = 9; i < 15; i += 1) {
      setFunctionModule(14 - i, 8, getBit(bits, i));
    }

    for (let i = 0; i < 8; i += 1) {
      setFunctionModule(size - 1 - i, 8, getBit(bits, i));
    }
    for (let i = 8; i < 15; i += 1) {
      setFunctionModule(8, size - 15 + i, getBit(bits, i));
    }
    setFunctionModule(8, size - 8, true);
  };

  drawFormatBits(0);

  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i += 1) {
      rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    }
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i += 1) {
      const color = getBit(bits, i);
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunctionModule(a, b, color);
      setFunctionModule(b, a, color);
    }
  }

  // Zigzag de codewords
  let bitIdx = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert += 1) {
      for (let j = 0; j < 2; j += 1) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFunction[y][x] && bitIdx < allCodewords.length * 8) {
          modules[y][x] = getBit(
            allCodewords[bitIdx >>> 3],
            7 - (bitIdx & 7)
          );
          bitIdx += 1;
        }
      }
    }
  }

  // Aplicação de máscara 0 ((x + y) % 2 === 0) + Format Bits finais
  const mask = 0;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (!isFunction[y][x] && (x + y) % 2 === 0) {
        modules[y][x] = !modules[y][x];
      }
    }
  }
  drawFormatBits(mask);

  return modules;
}

export function renderQrSvgString(
  text: string,
  margin = 3
): { svg: string; size: number; pathData: string } {
  const matrix = generateQrMatrix(text);
  const count = matrix.length;
  const total = count + margin * 2;
  const parts: string[] = [];

  for (let y = 0; y < count; y += 1) {
    for (let x = 0; x < count; x += 1) {
      if (matrix[y][x]) {
        parts.push(`M${x + margin},${y + margin}h1v1h-1z`);
      }
    }
  }

  const pathData = parts.join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${pathData}" fill="#000000"/></svg>`;
  return { svg, size: total, pathData };
}
