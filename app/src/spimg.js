// Speaking unit → episode photo (thematic match), served from img/ep/.
const M = { u01:"m14",u02:"s01",u03:"d13",u04:"m07",u05:"s06",u06:"s05",u07:"m04",u08:"s11",u09:"t01",u10:"s04",u11:"m05",u12:"m17",
u37:"p07",u38:"p08",u39:"s02",u40:"m11",u41:"m13",u42:"s12",u43:"bm06",u44:"bm12",
u13:"dd01",u14:"bm02",u15:"bm09",u16:"d04",u17:"bm01",u18:"cm04",u19:"t03",u20:"p02",u21:"d11",u22:"d22",u23:"d03",u24:"p01",
u45:"d08",u46:"t04",u47:"d12",u48:"p06",u49:"cl03",u50:"bm04",u51:"xl01",u52:"d15",
u25:"bm03",u26:"cp04",u27:"d19",u28:"d07",u29:"lc10",u30:"cl06",u31:"dd04",u32:"cp08",u33:"lc07",u34:"cm06",u35:"bm05",u36:"bm08",
u53:"t07",u54:"bm11",u55:"lc04",u56:"xl02",u57:"cm05",u58:"d17",u59:"dd02",u60:"t02",
u61:"xl03",u62:"dd03",u63:"cl04",u64:"cp06",u65:"lc08",u66:"cp02",u67:"cl01",u68:"cl05",u69:"cm02",u70:"bm07",
u71:"dd05",u72:"xl04",u73:"cp01",u74:"xl05",u75:"cl02",u76:"cm01",u77:"xl06",u78:"cp05",u79:"dd06",u80:"cm03" };
export const spImg = (id) => "img/ep/" + (M[id] || "m14") + ".webp";
export const epImg = (id) => "img/ep/" + id + ".webp";
