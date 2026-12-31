export const fileLimit = 4 * 1024 * 1024;
export const formats: Record<string,string> = {
  pdf:"application/pdf", png:"image/png", jpg:"image/jpeg", jpeg:"image/jpeg", webp:"image/webp",
  mp3:"audio/mpeg", wav:"audio/wav", ogg:"audio/ogg", flac:"audio/flac", m4a:"audio/mp4", webm:"audio/webm",
};

export function matchesMedia(bytes:Uint8Array, mime:string) {
  const starts = (s:string, pos=0)=>[...s].every((c,i)=>bytes[pos+i]===c.charCodeAt(0));
  switch(mime) {
    case "application/pdf": return starts("%PDF-");
    case "image/png": return starts("\x89PNG\r\n\x1a\n");
    case "image/jpeg": return starts("\xff\xd8\xff");
    case "image/webp": return starts("RIFF") && starts("WEBP",8);
    case "audio/wav": return starts("RIFF") && starts("WAVE",8);
    case "audio/mpeg": return starts("ID3") || (bytes[0]===255 && (bytes[1]&224)===224);
    case "audio/flac": return starts("fLaC");
    case "audio/ogg": return starts("OggS");
    case "audio/mp4": return starts("ftyp",4);
    case "audio/webm": return starts("\x1a\x45\xdf\xa3");
    default: return false;
  }
}
