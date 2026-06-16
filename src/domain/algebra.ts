export type Vector4 = [number, number, number, number];
export type Matrix4 = [Vector4, Vector4, Vector4, Vector4];

export function dot4(a: Vector4, b: Vector4): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
}

export function matVec4(matrix: Matrix4, vector: Vector4): Vector4 {
  return [
    dot4(matrix[0], vector),
    dot4(matrix[1], vector),
    dot4(matrix[2], vector),
    dot4(matrix[3], vector),
  ];
}

export function transpose4(matrix: Matrix4): Matrix4 {
  return [
    [matrix[0][0], matrix[1][0], matrix[2][0], matrix[3][0]],
    [matrix[0][1], matrix[1][1], matrix[2][1], matrix[3][1]],
    [matrix[0][2], matrix[1][2], matrix[2][2], matrix[3][2]],
    [matrix[0][3], matrix[1][3], matrix[2][3], matrix[3][3]],
  ];
}

export function multiply4(a: Matrix4, b: Matrix4): Matrix4 {
  const bt = transpose4(b);
  return [
    [dot4(a[0], bt[0]), dot4(a[0], bt[1]), dot4(a[0], bt[2]), dot4(a[0], bt[3])],
    [dot4(a[1], bt[0]), dot4(a[1], bt[1]), dot4(a[1], bt[2]), dot4(a[1], bt[3])],
    [dot4(a[2], bt[0]), dot4(a[2], bt[1]), dot4(a[2], bt[2]), dot4(a[2], bt[3])],
    [dot4(a[3], bt[0]), dot4(a[3], bt[1]), dot4(a[3], bt[2]), dot4(a[3], bt[3])],
  ];
}

export function add4(a: Vector4, b: Vector4): Vector4 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2], a[3] + b[3]];
}

export function scale4(vector: Vector4, scalar: number): Vector4 {
  return [vector[0] * scalar, vector[1] * scalar, vector[2] * scalar, vector[3] * scalar];
}

export function normInf4Vector(vector: Vector4): number {
  return Math.max(Math.abs(vector[0]), Math.abs(vector[1]), Math.abs(vector[2]), Math.abs(vector[3]));
}

export function normInf4Matrix(matrix: Matrix4): number {
  return Math.max(
    Math.abs(matrix[0][0]) + Math.abs(matrix[0][1]) + Math.abs(matrix[0][2]) + Math.abs(matrix[0][3]),
    Math.abs(matrix[1][0]) + Math.abs(matrix[1][1]) + Math.abs(matrix[1][2]) + Math.abs(matrix[1][3]),
    Math.abs(matrix[2][0]) + Math.abs(matrix[2][1]) + Math.abs(matrix[2][2]) + Math.abs(matrix[2][3]),
    Math.abs(matrix[3][0]) + Math.abs(matrix[3][1]) + Math.abs(matrix[3][2]) + Math.abs(matrix[3][3]),
  );
}

export function solve4(matrix: Matrix4, rhs: Vector4): Vector4 | null {
  const augmented = matrix.map((row, rowIndex) => [...row, rhs[rowIndex]] as [number, number, number, number, number]);

  for (let col = 0; col < 4; col += 1) {
    let pivotRow = col;
    for (let row = col + 1; row < 4; row += 1) {
      if (Math.abs(augmented[row][col]) > Math.abs(augmented[pivotRow][col])) {
        pivotRow = row;
      }
    }

    if (Math.abs(augmented[pivotRow][col]) < 1e-12) {
      return null;
    }

    if (pivotRow !== col) {
      [augmented[col], augmented[pivotRow]] = [augmented[pivotRow], augmented[col]];
    }

    const pivot = augmented[col][col];
    for (let cursor = col; cursor < 5; cursor += 1) {
      augmented[col][cursor] /= pivot;
    }

    for (let row = 0; row < 4; row += 1) {
      if (row === col) {
        continue;
      }
      const factor = augmented[row][col];
      for (let cursor = col; cursor < 5; cursor += 1) {
        augmented[row][cursor] -= factor * augmented[col][cursor];
      }
    }
  }

  return [augmented[0][4], augmented[1][4], augmented[2][4], augmented[3][4]];
}

export function inverse4(matrix: Matrix4): Matrix4 | null {
  const columns: Vector4[] = [];
  for (let index = 0; index < 4; index += 1) {
    const basis: Vector4 = [0, 0, 0, 0];
    basis[index] = 1;
    const solved = solve4(matrix, basis);
    if (!solved) {
      return null;
    }
    columns.push(solved);
  }

  return [
    [columns[0][0], columns[1][0], columns[2][0], columns[3][0]],
    [columns[0][1], columns[1][1], columns[2][1], columns[3][1]],
    [columns[0][2], columns[1][2], columns[2][2], columns[3][2]],
    [columns[0][3], columns[1][3], columns[2][3], columns[3][3]],
  ];
}