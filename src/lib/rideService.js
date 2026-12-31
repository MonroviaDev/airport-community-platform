import { supabase } from "./supabase";
export async function rides(demo, op = "read", args = {}) {
  if (demo !== null)
    return (await import("./rideDemo")).simulate(demo, op, args);
  if (!supabase) throw Error("Sign-in is unavailable on this deployment.");
  const { data, error } = await supabase.rpc("gateway_rides", { op, args });
  if (error)
    throw Error(
      error.code === "PGRST202"
        ? "This database needs the Gateway rides migration. Try the test mode below."
        : error.message,
    );
  const queue = await supabase.rpc("gateway_review_queue");
  return { ...data, queue: queue.data };
}
export async function photoBlob(file) {
  if (
    !file ||
    file.size > 12000000 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    throw Error("Choose a photo under 12 MB (JPEG, PNG or WebP).");
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const ratio = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  canvas.width = bitmap.width * ratio;
  canvas.height = bitmap.height * ratio;
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.9),
  );
  canvas.width = canvas.height = 0;
  if (!blob || blob.size > 5242880) throw Error("Choose a smaller photo.");
  return blob;
}
export async function submitScan(user, kind, file) {
  const blob = await photoBlob(file);
  const path = user + "/" + kind + "/" + crypto.randomUUID() + ".jpg";
  const upload = await supabase.storage
    .from("gateway-evidence")
    .upload(path, blob, {
      contentType: "image/jpeg",
      upsert: false,
      cacheControl: "0",
    });
  if (upload.error)
    throw Error("Upload failed. Check that document intake is enabled.");
  const result = await supabase.rpc("gateway_submit_doc", {
    kind_name: kind,
    object_path: path,
  });
  if (result.error)
    throw Error(
      "Photo uploaded but the review could not be queued. Contact the administrator before retrying.",
    );
}
export const kinds = {
  id: "Government ID",
  license: "Driver’s license",
  insurance: "Auto insurance",
};
export function alerts(data) {
  return (data?.docs || [])
    .filter((d) => d.state === "approved" && d.remaining <= 30)
    .map(
      (d) =>
        kinds[d.kind] +
        (d.remaining < 0
          ? " expired"
          : d.remaining === 0
            ? " expires today"
            : " expires in " +
              d.remaining +
              (d.remaining === 1 ? " day" : " days")) +
        " · " +
        d.expires,
    );
}

export async function samplePhoto(label) {
  const canvas = document.createElement("canvas");
  canvas.width = 840;
  canvas.height = 460;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#093f3c";
  ctx.fillRect(0, 0, 840, 460);
  ctx.fillStyle = "#ffe291";
  ctx.font = "bold 30px sans-serif";
  ctx.fillText("GATEWAY    /    FICTIONAL SAMPLE", 44, 70);
  ctx.fillStyle = "white";
  ctx.font = "bold 52px sans-serif";
  ctx.fillText(label, 44, 170);
  ctx.font = "36px sans-serif";
  ctx.fillText("Casey T.    ·    Test member", 44, 250);
  ctx.fillText("Valid for 30 days from today", 44, 315);
  ctx.fillStyle = "#ffe291";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText("NOT VALID FOR IDENTIFICATION OR COVERAGE", 44, 415);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg"));
}
