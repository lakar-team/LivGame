/* Turns a picture someone chose into the one that is kept: cut to 16:9, at most 1200 wide, always a JPEG of about 100 KB or less so the database lasts.
   Used by /add/ and /stats/. Gives a data: address, or fails when the file is no picture or is too small. */
window.shrinkPicture = async function (src) {
  var b = await createImageBitmap(src); if (b.width < 200 || b.height < 110) throw new Error("small");
  var k = 16 / 9, w = Math.min(b.width, b.height * k), h = w / k, c = document.createElement("canvas"), x = c.getContext("2d"), d = "";
  for (var t of [[1200, .8], [1200, .68], [1000, .68], [1000, .55], [800, .55], [640, .5]]) {      // the first that is small enough
    var W = Math.min(t[0], Math.round(w)); c.width = W; c.height = Math.round(W / k); x.imageSmoothingQuality = "high"; x.fillStyle = "#17181c"; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, (b.width - w) / 2, (b.height - h) / 2, w, h, 0, 0, c.width, c.height);
    d = c.toDataURL("image/jpeg", t[1]); if (d.length < 135000) break;
  }
  return d;
};
