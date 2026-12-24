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
// Arabic and Italian episodes reuse the photo of an English episode on the same theme.
const A = { aa01:"m17",aa02:"m06",aa03:"m14",aa04:"m03",aa05:"m05",aa06:"d08",aa07:"p08",aa08:"m07",aa09:"m01",aa10:"m09",aa11:"p07",aa12:"d06",
ab01:"t04",ab02:"m11",ab03:"s04",ab04:"s02",ab05:"s06",ab06:"s08",ab07:"d22",ab08:"cp07",
ac01:"d03",ac02:"d18",ac03:"d16",ac04:"d11",ac05:"p01",ac06:"lc09",ac07:"lc03",ac08:"p02",
ad01:"bm09",ad02:"cp05",ad03:"t08",ad04:"cl05",ad05:"cm06",ad06:"n07",ad07:"lc07",ad08:"d21",
ap01:"s10",ap02:"m05",ap03:"m04",ap04:"m15",ap05:"m13",ap06:"m17",ap07:"d20",ap08:"d13",ap09:"p05",ap10:"d08",
ab09:"d10",ab10:"m14",ab11:"d18",ab12:"s12",ab13:"m09",ab14:"m07",
ac09:"m12",ac10:"xl01",ac11:"p04",ac12:"n07",ac13:"s04",ac14:"dd05",
ad09:"m11",ad10:"n08",ad11:"bm08",ad12:"n05",
ae01:"lc06",ae02:"cl05",ae03:"cp05",ae04:"cm05",ae05:"cl03",ae06:"dd06",ae07:"xl06",ae08:"n05",ae09:"n07",ae10:"cp02",
ia01:"m14",ia02:"m13",ia03:"m07",ia04:"s04",ia05:"m15",ia06:"t05",ia07:"d06",ia08:"m09",
ib01:"d18",ib02:"d03",ib03:"p07",ib04:"d22",ib05:"t04",ib06:"p03",ib07:"p02",ib08:"d08",
ic01:"dd05",ic02:"bm13",ic03:"cp03",ic04:"cp01",ic05:"cm06",ic06:"lc09",ic07:"xl03",ic08:"cp07",
id01:"lc10",id02:"cl01",id03:"p04",id04:"n07",id05:"n05",id06:"dd01",
ie01:"cp05",ie02:"xl03",ie03:"cm05",ie04:"n07" };
export const epImg = (id) => "img/ep/" + (A[id] || id) + ".webp";
