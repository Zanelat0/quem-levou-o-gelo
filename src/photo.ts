export const MAX_PHOTO = 5 * 1024 * 1024;

export async function preparePhoto(file: File) {
  if (file.size > 50 * 1024 * 1024) throw new Error('Escolha uma foto de até 50 MB para processar.');
  let source: Blob = file;
  if (/hei[cf]/i.test(file.name.split('.').pop() || '') || /hei[cf]/i.test(file.type)) {
    const { heicTo } = await import('heic-to/csp');
    source = await heicTo({ blob: file, type: 'image/jpeg', quality: 0.9 });
  }
  const url = URL.createObjectURL(source);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Este navegador não conseguiu preparar a foto.');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82, 0.7, 0.55]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (blob && blob.size <= MAX_PHOTO) return blob;
    }
    throw new Error('A foto ficou acima de 5 MB. Escolha uma imagem menor.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function encodePhoto(photo: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não deu para ler a foto.'));
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.readAsDataURL(photo);
  });
}
