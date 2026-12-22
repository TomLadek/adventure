import path from "path";
import fs from "fs";
import spawn from "cross-spawn";

const chars = [
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
  'a','b','c','d','e','f','g','h','i','j','k','l','m','n','o','p','q','r','s','t','u','v','w','x','y','z',
  'A','B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z'
]

export const resourcePath = process.env.RESOURCE_PATH;

export function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); // $& means the whole matched string
}

export function pad(str, length = 2) {
  let finalStr = String(str)

  while (finalStr.length < length)
  finalStr = "0" + finalStr;

  return finalStr;
}

export function getRandomId(length = 4) {
  let res = ""

  for (let i = 0; i < length; i++) {
    res += chars[Math.floor(Math.random() * chars.length)]
  }

  return res
}

export async function generateScaledImage(imgPath, originalDir, originalName, targetSize) {
  // TODO save directory contents and only generate scaled images if they don't already exist
  function getSrcImageExtension() {
    return fs
            .readdirSync(path.resolve(imgPath, originalDir))
            .reduce((ext, imgFile) => {
              const match = imgFile.match(new RegExp(`${escapeRegExp(originalName)}\\.(?<imgExt>[a-zA-Z0-9]+)`));

              if (match)
                ext = match.groups.imgExt.toLowerCase();

              return ext;
            }, "") || "jpg";
  }

  function parseSize(sizeStr) {
    const allowedSizes = {
            widths: [320, 576, 640, 768, 960, 992, 1200, 1400, 1600, 1920, 2200],
            heights: [96, 192, 288]
          },
          match = sizeStr.match(/^(?<width>\d+)x(?<height>\d+)$/);

    if (!match)
      throw new Error(`invalid size '${targetSize}'`);

    const width = Number(match.groups.width) || null,
          height = Number(match.groups.height) || null;

    if (width === null && allowedSizes.heights.indexOf(height) < 0
         || height === null && allowedSizes.widths.indexOf(width) < 0
         || width !== null && height !== null) {
      throw new Error(`unsupported size '${sizeStr}'`);
    }

    return { width, height };
  }

  const srcImgExtension = getSrcImageExtension(),
        srcImgName = originalName,
        srcImgNameWithExtension = `${srcImgName}.${srcImgExtension}`,
        srcImgPath = path.resolve(imgPath, originalDir, srcImgNameWithExtension),
        { width, height } = parseSize(targetSize),
        sizeSuffix = targetSize,
        scaledImgExtension = /^(gif|png)$/.test(srcImgExtension) ? srcImgExtension : "avif",
        scaledImgNameWithExtension = `${srcImgName}_${sizeSuffix}.${scaledImgExtension}`,
        scaledImgDestPath = path.resolve(imgPath, originalDir, scaledImgNameWithExtension),
        // An animated GIF is only loaded completely (all frames) with n=-1
        srcImgInput = scaledImgExtension === "gif" ? `${srcImgPath}[n=-1]` : srcImgPath;

  // vipsthumbnail auto-rotates according to EXIF orientation. Keeping only the ICC
  // profile strips EXIF/XMP/IPTC but preserves wide-gamut colours (e.g. Display P3 photos).
  await runCommand("vipsthumbnail", [
    srcImgInput,
    "--size", `${width ?? ""}x${height ?? ""}`,
    // The output path must be absolute, a relative one is resolved against the input's directory
    "-o", `${scaledImgDestPath}[${SCALED_IMG_SAVE_OPTIONS[scaledImgExtension]}]`
  ]);

  return scaledImgDestPath;
}

// AVIF Q=55/effort=3 vs. the previous GraphicsMagick WEBP Q=50 (benchmarked on photos at all
// allowed sizes): about the same total file size, much better quality (SSIMULACRA2 63.5 vs. 50.9)
// and nearly the same processing speed. Q=50 would be ~22% smaller than WEBP at SSIMULACRA2 57.6.
// effort=4 gains a little quality but takes ~2.3x as long.
const SCALED_IMG_SAVE_OPTIONS = {
  avif: "Q=55,effort=3,keep=icc",
  png: "keep=icc",
  gif: "keep=icc"
};

function runCommand(command, args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(command, args);
    let stderr = "";

    proc.stderr.on("data", (data) => stderr += data);
    proc.on("error", (err) => {
      reject(new Error(`Could not execute '${command}' (is it installed and on the PATH?): ${err.message}`));
    });
    proc.on("close", (code, signal) => {
      if (code !== 0 || signal !== null)
        return reject(new Error(`Command failed (${command} ${args.join(" ")}): ${stderr.trim() || `exit code ${code}, signal ${signal}`}`));

      resolve();
    });
  });
}

export function getPrimitiveValues(obj) {
  let result = [];

  if (Array.isArray(obj)) {
    obj.forEach(item => {
      result = result.concat(getPrimitiveValues(item));
    });
  } else if (typeof obj === 'object') {
    Object.keys(obj).forEach(key => {
      result = result.concat(getPrimitiveValues(obj[key]));
    });
  } else {
    result.push(obj);
  }

  return result.filter(item => {
    return typeof item !== 'object';
  });
}

export function sanitizeUrlPath(dirtyUrlPath, defaultUrlPath = "my-adventure") {
  const res = dirtyUrlPath.trim().replace(/^\/+|\/+$|\s/g, "").toLowerCase();

  if (!res)
    return defaultUrlPath;

  return res;
}