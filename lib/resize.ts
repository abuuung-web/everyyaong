/** 긴 변을 size px로 줄인다. 다시 그리면서 사진에 든 위치 정보도 지워진다. */
export async function resize(photo: Blob, size: number) {
  const bitmap = await createImageBitmap(photo);
  const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width * scale;
  canvas.height = bitmap.height * scale;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.7));
  if (!blob) throw new Error("사진을 변환하지 못했습니다");
  return blob;
}
