/* =========================================================================
   plan-core.js  —  ตรรกะกลางของระบบห้องปลอดฝุ่น
   ใช้ร่วมกันระหว่าง index.html (แดชบอร์ด) และ story.html (หน้าเล่าเรื่อง)
   แก้สูตรหรือกฎที่ไฟล์นี้ที่เดียว ตัวเลขทั้งสองหน้าจะตรงกันเสมอ
   ========================================================================= */
(function (root) {
    "use strict";

    /* ---------- ค่าตั้งต้นของการคำนวณ (แก้ได้จากหน้าแดชบอร์ด) ---------- */
    var PLAN_SETTING_FIELDS = [
        ["defaultH",      "ความสูงเพดานสมมติ เมื่อไม่ได้กรอก (ม.)", 2.7],
        ["achPurifier",   "เครื่องฟอก: รอบการฟอกเป้าหมาย (เท่าของปริมาตรห้อง/ชม.)", 3],
        ["cadrUnit",      "เครื่องฟอก: CADR ต่อเครื่อง (ลบ.ม./ชม.)", 300],
        ["pricePurifier", "เครื่องฟอก: ราคาต่อเครื่อง (บาท)", 6000],
        ["achPP",         "Positive pressure DIY: อัตราเติมอากาศ (เท่าของปริมาตรห้อง/ชม.)", 2],
        ["m3PerPerson",   "Positive pressure DIY: อากาศสดต่อคน (ลบ.ม./ชม.)", 25],
        ["flowPP",        "Positive pressure DIY: ลมที่จ่ายได้จริงต่อชุด หลังผ่านแผ่นกรอง (ลบ.ม./ชม.)", 150],
        ["pricePP",       "Positive pressure DIY: ราคาต่อชุด (บาท)", 2500],
        ["priceSheet",    "แผ่นกรองติดแอร์: ราคาต่อแอร์ 1 เครื่อง (บาท)", 400],
        ["priceSeal",     "อุดช่องรั่ว ขอบประตู-หน้าต่าง: ราคาต่อห้อง (บาท)", 500],
        ["priceCO2",      "เครื่องวัด CO₂: ราคาต่อห้อง (บาท)", 1500]
    ];

    /* ---------- กฎจัดลำดับความเร่งด่วน เรียงจากกลุ่มเปราะบางที่สุด ---------- */
    var PLAN_RULES = [
        [/TB/,                       3, "ห้องแยกโรคติดเชื้อทางอากาศ ต้องคงความดันลบไว้เพื่อไม่ให้เชื้อออกนอกห้อง ห้ามทำเป็น positive pressure แต่ใส่เครื่องฟอกแบบหมุนเวียนในห้องเพื่อลดฝุ่นได้"],
        [/NICU|ทารก/,                1, "ทารกแรกเกิดและทารกป่วยหนัก ปอดยังพัฒนาไม่เต็มที่ เป็นกลุ่มเปราะบางที่สุด"],
        [/กุมาร/,                    1, "เด็กเล็กหายใจเร็ว ได้รับฝุ่นต่อน้ำหนักตัวมากกว่าผู้ใหญ่ และนอนรักษาต่อเนื่อง"],
        [/วิกฤต|ICU/,                1, "ผู้ป่วยวิกฤต หลายรายมีภาวะหัวใจหรือปอดล้มเหลวอยู่แล้ว"],
        [/หลังคลอด/,                 1, "ทารกแรกเกิดอยู่กับมารดาตลอด 24 ชั่วโมง"],
        [/ห้องคลอด|รอคลอด/,          1, "หญิงคลอดและทารกแรกเกิดในชั่วโมงแรกของชีวิต"],
        [/ไตเทียม/,                  1, "ผู้ป่วยไตเรื้อรังเสี่ยงโรคหัวใจและหลอดเลือดสูง มาฟอกไตครั้งละหลายชั่วโมง สัปดาห์ละหลายครั้ง"],
        [/มลพิษ/,                    4, "เป็นจุดซักประวัติและสอบสวนโรคเบื้องต้น ไม่มีการรักษา (หากต้องรักษาจะส่งต่อ) และผู้รับบริการมักป้องกันตนเองมาแล้ว"],
        [/ฝากครรภ์/,                 2, "หญิงตั้งครรภ์ ฝุ่นมีผลต่อทารกในครรภ์"],
        [/หอผู้ป่วย|ห้องพิเศษ/,       2, "ผู้ป่วยในนอนรักษาต่อเนื่อง 24 ชั่วโมง มีผู้สูงอายุและผู้ป่วยโรคเรื้อรังจำนวนมาก"],
        [/ฉุกเฉิน|\(ER\)/,           2, "ผู้ป่วยฉุกเฉิน รวมถึงผู้ป่วยหอบหืด ถุงลมโป่งพอง และโรคหัวใจกำเริบ"],
        [/Wound/i,                   2, "ผู้ป่วยแผลเรื้อรัง ส่วนใหญ่เป็นผู้สูงอายุและผู้ป่วยเบาหวาน"],
        [/ผ่าตัด|วิสัญญี|surgery|St[r]?erile/i, 2, "ผู้ป่วยผ่าตัดและดมยาสลบ อยู่ระยะสั้นแต่ระบบหายใจเปราะบางในช่วงนั้น"],
        [/ส่องกล้อง/,                3, "ผู้ป่วยทำหัตถการระยะสั้น"],
        [/OPD/,                      3, "ผู้ป่วยนอกอยู่ระยะสั้น แต่มีจำนวนมากและมีกลุ่มเสี่ยงปนอยู่"],
        [/กายภาพ|ฟื้นฟู|แผนไทย/,      3, "ผู้ป่วยนอกมารับบริการเป็นครั้ง ครั้งละไม่นาน"],
        [/ฟัน|CT|X-ray|แลป|อาชีวเวชกรรม/i, 3, "ผู้รับบริการอยู่ระยะสั้น ส่วนใหญ่สุขภาพค่อนข้างแข็งแรง"],
        [/ประชุม|ควบคุมโรค/,         4, "ไม่ใช่พื้นที่ดูแลผู้ป่วยโดยตรง ผู้ใช้ส่วนใหญ่เป็นเจ้าหน้าที่"],
        [/โถง/,                      4, "โถงเปิดโล่ง ปิดห้องไม่ได้ คนอยู่ระยะสั้น"]
    ];

    var PLAN_LEVEL_NAMES = { 1: "ระดับ 1 เร่งด่วนที่สุด", 2: "ระดับ 2 เร่งด่วน", 3: "ระดับ 3 ปานกลาง", 4: "ระดับ 4 รอได้" };
    var PLAN_LEVEL_SHORT = { 1: "เร่งด่วนที่สุด", 2: "เร่งด่วน", 3: "ปานกลาง", 4: "รอได้" };
    var PLAN_LEVEL_COLORS = { 1: "#b91c1c", 2: "#c2410c", 3: "#a16207", 4: "#475569" };
    var PLAN_METHOD_NAMES = {
        purifier: "เครื่องฟอกอากาศ",
        pp: "Positive pressure DIY",
        sheet: "แผ่นกรองติดแอร์",
        other: "อุดช่องรั่ว + เครื่องวัด CO₂",
        keep: "คงระบบเดิม ไม่ใช้งบ"
    };

    /* ---------- ตัวช่วยพื้นฐาน ---------- */
    function num(v) {
        var n = parseFloat(String(v == null ? "" : v).replace(/,/g, ""));
        return isNaN(n) || n <= 0 ? null : n;
    }
    function baht(n) { return Math.round(n).toLocaleString("th-TH") + " บาท"; }
    function esc(v) {
        return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    }
    function defaultSettings() {
        var s = {};
        PLAN_SETTING_FIELDS.forEach(function (f) { s[f[0]] = f[2]; });
        return s;
    }

    /* ---------- อ่านแถวจาก Google Sheets ให้เป็นวัตถุห้อง ---------- */
    function buildPlanRoom(row) {
        var building = (row["อาคาร"] || "-").trim();
        var name = (row["ชื่อ/รายละเอียดห้อง"] || "").trim();

        var keys = Object.keys(row);
        var sysKey = keys.find(function (k) { return k.indexOf("ระบบปรับอากาศ") >= 0 || k.indexOf("อุปกรณ์กรองฝุ่น") >= 0; });
        var sys = sysKey ? (row[sysKey] || "") : "";

        var acKey = keys.find(function (k) { return k.indexOf("เครื่องปรับอากาศ") >= 0 || k.indexOf("แอร์") >= 0; });
        var acRaw = acKey ? String(row[acKey] || "") : "";

        var purKey = keys.find(function (k) { return k.indexOf("เครื่องฟอก") >= 0; });
        var purRaw = purKey ? String(row[purKey] || "") : "";

        var note = row["หมายเหตุ"] || "";
        var full = Object.keys(row).map(function (k) { return row[k]; }).join(" ").toLowerCase();
        var subMatch = note.match(/(\d+)\s*ห้อง/);

        var ruleIndex = PLAN_RULES.findIndex(function (r) { return r[0].test(name); });
        if (ruleIndex < 0) ruleIndex = PLAN_RULES.length;
        var rule = PLAN_RULES[ruleIndex] || [null, 3, "ยังไม่ได้จัดกลุ่ม โปรดระบุเหตุผล"];

        var acCount = parseInt(acRaw, 10) || 0;
        var purCount = parseInt(purRaw, 10) || 0;

        return {
            key: building + "|" + name, building: building, name: name,
            sub: subMatch ? parseInt(subMatch[1], 10) : 1,
            hasAC: sys.indexOf("เครื่องปรับอากาศ") >= 0 || sys.indexOf("แอร์") >= 0 || acCount > 0,
            central: acRaw.indexOf("เซ็นทรัล") >= 0,
            acCount: acCount,
            purCount: purCount,
            sysPurifier: sys.indexOf("เครื่องฟอก") >= 0 || purCount > 0,
            pressure: full.indexOf("positive pressure") >= 0 ? "positive" : (full.indexOf("negative pressure") >= 0 ? "negative" : ""),
            ruleIndex: ruleIndex, defaultLevel: rule[1], defaultReason: rule[2],
            saved: {}
        };
    }

    function roomLevel(r) { return parseInt(r.saved.level, 10) || r.defaultLevel; }
    function roomReason(r) { return r.saved.reason || r.defaultReason; }

    function recommendMethod(r) {
        /* ห้องความดันลบยังไม่ปลอดฝุ่น เพราะไม่มีอุปกรณ์กรอง
           แต่ใส่เครื่องฟอกแบบหมุนเวียนในห้องได้ เพราะไม่เปลี่ยนทิศทางลม */
        if (r.pressure === "negative") return "purifier";
        if (r.pressure === "positive") return "keep";
        if (!r.hasAC) return "pp";
        if (r.purCount > 0) return "purifier";
        if (roomLevel(r) <= 2 || r.central) return "purifier";
        return "sheet";
    }

    /* ---------- คำนวณวิธีและราคาของห้องหนึ่งห้อง ---------- */
    function calcPlan(r, s) {
        s = s || defaultSettings();
        var d = r.saved;
        var w = num(d.w), l = num(d.l), people = num(d.people) || 0;
        var area = (w && l) ? w * l : num(d.area);
        var assumedH = !num(d.h);
        var h = num(d.h) || s.defaultH;

        var manualVol = num(d.vol_m3);
        var vol = manualVol ? manualVol : (area ? area * h : null);
        var out = { area: area, vol: vol, assumedH: assumedH, h: h, manualVol: manualVol, methods: {} };

        /* เครื่องฟอกอากาศ */
        var pu = { warn: "", hint: "" };
        if (vol) {
            pu.need = vol * s.achPurifier;
            var currentCadr = num(d.existingCadr) || 0;
            var remainingNeed = Math.max(0, pu.need - currentCadr);
            pu.n = Math.ceil(remainingNeed / s.cadrUnit);
            pu.cost = pu.n * s.pricePurifier * r.sub;

            if (currentCadr >= pu.need) {
                pu.text = "ต้องการ CADR " + Math.round(pu.need).toLocaleString() + " ลบ.ม./ชม. (มีแล้ว " + currentCadr + ") เพียงพอแล้ว ไม่ต้องซื้อเพิ่ม";
                pu.cost = 0;
            } else if (currentCadr > 0) {
                pu.text = "ต้องการ CADR " + Math.round(pu.need).toLocaleString() + " (มีเครื่องเดิม CADR " + currentCadr + ") ขาดอีก " + Math.round(remainingNeed).toLocaleString() + " ลบ.ม./ชม. = ซื้อเพิ่ม " + pu.n + " เครื่อง";
            } else {
                pu.text = "ต้องการ CADR รวม " + Math.round(pu.need).toLocaleString() + " ลบ.ม./ชม. = ซื้อใหม่ " + pu.n + " เครื่อง";
                if (r.purCount > 0) {
                    pu.hint = '*พบเครื่องเดิม ' + r.purCount + ' เครื่อง โปรดระบุ "CADR เครื่องเดิมรวม" ในช่องด้านบนเพื่อนำมาคำนวณหักลบยอดซื้อ';
                }
            }
            if (r.sub > 1) pu.text += " ต่อห้อง × " + r.sub + " ห้อง";
        }
        if (r.pressure === "negative") {
            pu.hint = "ใช้ได้กับห้องความดันลบ เพราะเครื่องฟอกหมุนเวียนอากาศภายในห้อง ไม่เติมลมเข้าหรือดูดลมออก ความดันห้องจึงไม่เปลี่ยน ห้ามปิดระบบความดันลบเพื่อกันฝุ่น ให้เปิดตามความจำเป็นทางการแพทย์";
        }
        else if (!r.hasAC) pu.warn = "ไม่แนะนำ: ห้องไม่มีแอร์ ถ้าปิดห้องเพื่อเปิดเครื่องฟอก CO₂ จะคั่งและห้องจะร้อน";
        else if (!pu.hint) pu.hint = "ต้องปิดประตูหน้าต่าง และเปิดระบายอากาศช่วงฝุ่นน้อยเพื่อลด CO₂";
        out.methods.purifier = pu;

        /* Positive pressure DIY */
        var pp = { warn: "", hint: "" };
        if (vol) {
            pp.need = Math.max(vol * s.achPP, people * s.m3PerPerson);
            pp.n = Math.ceil(pp.need / s.flowPP);
            pp.cost = pp.n * s.pricePP * r.sub;
            pp.text = "ต้องเติมอากาศ " + Math.round(pp.need).toLocaleString() + " ลบ.ม./ชม. = " + pp.n + " ชุด" + (r.sub > 1 ? " ต่อห้อง × " + r.sub + " ห้อง" : "");
        }
        if (r.pressure === "negative") pp.warn = "ห้ามทำก่อนปรึกษาทีมควบคุมการติดเชื้อ: ห้องนี้บันทึกเป็น negative pressure";
        else if (r.pressure === "positive") pp.hint = "ห้องนี้เป็น positive pressure อยู่แล้ว";
        else if (!r.hasAC) pp.hint = "อากาศที่เติมเข้าผ่านการกรองแต่ไม่ได้ทำให้เย็น ต้องตรวจว่าอุณหภูมิห้องไม่เกิน 30 °C";
        else pp.warn = "ไม่แนะนำสำหรับห้องแอร์: การเติมอากาศจากภายนอกจะทำให้ห้องร้อนขึ้น แอร์ทำงานหนักและเปลืองไฟ (เหมาะกับห้องพัดลมมากกว่า)";
        out.methods.pp = pp;

        /* แผ่นกรองติดแอร์ */
        var sh = { warn: "", hint: "" };
        if (!r.hasAC) sh.warn = "ใช้ไม่ได้: ห้องไม่มีแอร์";
        else if (r.central) sh.warn = "เซ็นทรัลแอร์: ต้องให้ช่างประเมินการใส่แผ่นกรองที่เครื่องส่งลมหรือช่องลมกลับ ประเมินราคาจากหน้านี้ไม่ได้";
        else {
            var n = r.acCount || 1;
            sh.n = n;
            sh.cost = n * s.priceSheet * r.sub;
            sh.text = n + " เครื่อง" + (r.acCount ? "" : " (ไม่ได้ระบุจำนวนแอร์ สมมติ 1 เครื่อง)") + (r.sub > 1 ? " ต่อห้อง × " + r.sub + " ห้อง" : "");
            sh.hint = "ถูกและเร็วที่สุด แต่กรองได้น้อยกว่าเครื่องฟอก และทำให้ลมแอร์เบาลง ไม่ต้องใช้ขนาดห้อง";
        }
        out.methods.sheet = sh;

        /* วิธีอื่น */
        out.methods.other = {
            warn: "", cost: (s.priceSeal + s.priceCO2) * r.sub,
            text: "อุดช่องรั่ว + เครื่องวัด CO₂" + (r.sub > 1 ? " × " + r.sub + " ห้อง" : ""),
            hint: "ใช้เสริมกับวิธีอื่น ลำพังอย่างเดียวลดฝุ่นได้จำกัด"
        };
        out.methods.keep = {
            warn: "", cost: 0,
            text: "มีระบบอยู่แล้ว ดูแลไส้กรองและวัดค่าฝุ่นในห้องเป็นระยะ",
            hint: ""
        };

        out.chosen = d.method || recommendMethod(r);
        var c = out.methods[out.chosen];
        out.chosenCost = (c && typeof c.cost === "number") ? c.cost : null;
        return out;
    }

    /* =====================================================================
       การลงทะเบียนห้องปลอดฝุ่นรายปี
       ชีตมีคอลัมน์ "ลงทะเบียนห้องปลอดฝุ่นปี 68" และ "...ปี 69"
       โค้ดนี้หาคอลัมน์จากรูปแบบชื่อ ไม่ผูกกับชื่อเต็ม
       ปีหน้าเพิ่มคอลัมน์ "ลงทะเบียนห้องปลอดฝุ่นปี 70" ได้เลย ไม่ต้องแก้โค้ด
       ===================================================================== */
    function regColumns(row) {
        var out = [];
        Object.keys(row).forEach(function (k) {
            if (k.indexOf("ลงทะเบียน") < 0) return;
            var m = k.match(/(\d{2,4})\s*$/);
            if (m) {
                out.push({ key: k, year: m[1].slice(-2) });
            } else {
                /* ชื่อคอลัมน์แบบเก่า "ลงทะเบียนห้องปลอดฝุ่นในปี" ที่เก็บปีไว้ในค่าของเซลล์ */
                var v = String(row[k] == null ? "" : row[k]).match(/(\d{2,4})/);
                if (v) out.push({ key: k, year: v[1].slice(-2) });
            }
        });
        out.sort(function (a, b) { return a.year < b.year ? -1 : 1; });
        return out;
    }
    function registeredYears(row) {
        return regColumns(row).filter(function (c) {
            var v = String(row[c.key] == null ? "" : row[c.key]).trim();
            return v !== "" && v !== "0" && v !== "-";
        }).map(function (c) { return c.year; });
    }
    function allRegYears(data) {
        var set = {};
        (data || []).forEach(function (row) {
            regColumns(row).forEach(function (c) { set[c.year] = true; });
        });
        return Object.keys(set).sort();
    }

    /* ---------- สถานะความพร้อมของแถวหนึ่งแถว ตรรกะเดียวกับตารางในแดชบอร์ด ---------- */
    function isReadyRow(row) {
        var purifierCountStr = row["จำนวนเครื่องฟอกอากาศต่อห้อง"] || "0";
        var fullRowText = Object.keys(row).map(function (k) { return row[k]; }).join(" ").toLowerCase();
        if (fullRowText.indexOf("positive pressure") >= 0) return true;
        if (fullRowText.indexOf("negative pressure") >= 0) return false;
        return (parseInt(purifierCountStr, 10) || 0) > 0;
    }
    function subRooms(row) {
        var m = (row["หมายเหตุ"] || "").match(/(\d+)\s*ห้อง/);
        return m ? parseInt(m[1], 10) : 1;
    }

    /* ---------- สถิติหน้าแรก ---------- */
    function dashboardStats(data) {
        var st = {
            totalAreas: 0, readyAreas: 0, pendingAreas: 0,
            totalRooms: 0, readyRooms: 0, pendingRooms: 0,
            buildings: {},
            years: allRegYears(data),      /* เช่น ["68","69"] */
            reg: {},                       /* reg["69"] = { areas, rooms } */
            regNone: 0, regNoneRooms: 0,   /* ไม่เคยลงทะเบียนเลยสักปี */
            newLatest: 0, lapsed: 0,       /* เพิ่มใหม่ปีล่าสุด / ปีก่อนมีแต่ปีล่าสุดไม่มี */
            latestYear: "", prevYear: ""
        };
        st.latestYear = st.years.length ? st.years[st.years.length - 1] : "";
        st.prevYear = st.years.length > 1 ? st.years[st.years.length - 2] : "";
        st.years.forEach(function (y) { st.reg[y] = { areas: 0, rooms: 0 }; });

        data.forEach(function (row) {
            var subRoomCount = subRooms(row);
            var isReady = isReadyRow(row);

            st.totalAreas++;
            st.totalRooms += subRoomCount;
            if (isReady) { st.readyAreas++; st.readyRooms += subRoomCount; }
            else { st.pendingAreas++; st.pendingRooms += subRoomCount; }

            var ys = registeredYears(row);
            ys.forEach(function (y) {
                if (!st.reg[y]) st.reg[y] = { areas: 0, rooms: 0 };
                st.reg[y].areas++;
                st.reg[y].rooms += subRoomCount;
            });
            if (!ys.length) { st.regNone++; st.regNoneRooms += subRoomCount; }
            if (st.latestYear) {
                var inLatest = ys.indexOf(st.latestYear) >= 0;
                var inPrev = st.prevYear ? ys.indexOf(st.prevYear) >= 0 : false;
                if (inLatest && !inPrev) st.newLatest++;
                if (inPrev && !inLatest) st.lapsed++;
            }

            var b = (row["อาคาร"] || "-").trim() || "-";
            st.buildings[b] = st.buildings[b] || { total: 0, ready: 0 };
            st.buildings[b].total++;
            if (isReady) st.buildings[b].ready++;
        });
        return st;
    }

    /* ---------- สรุปงบรายระดับ ตรรกะเดียวกับการ์ดสรุปในแดชบอร์ด ---------- */
    function planSummary(rooms, s) {
        var sum = { 1: 0, 2: 0, 3: 0, 4: 0 }, cnt = { 1: 0, 2: 0, 3: 0, 4: 0 }, subs = { 1: 0, 2: 0, 3: 0, 4: 0 };
        var missing = 0, methods = {};
        rooms.forEach(function (r) {
            var c = calcPlan(r, s), lv = roomLevel(r);
            cnt[lv]++;
            subs[lv] += r.sub;
            methods[c.chosen] = (methods[c.chosen] || 0) + 1;
            if (c.chosenCost == null) missing++; else sum[lv] += c.chosenCost;
        });
        return {
            sum: sum, cnt: cnt, subs: subs, missing: missing, methods: methods,
            total: sum[1] + sum[2] + sum[3] + sum[4]
        };
    }

    var PlanCore = {
        PLAN_SETTING_FIELDS: PLAN_SETTING_FIELDS,
        PLAN_RULES: PLAN_RULES,
        PLAN_LEVEL_NAMES: PLAN_LEVEL_NAMES,
        PLAN_LEVEL_SHORT: PLAN_LEVEL_SHORT,
        PLAN_LEVEL_COLORS: PLAN_LEVEL_COLORS,
        PLAN_METHOD_NAMES: PLAN_METHOD_NAMES,
        num: num, baht: baht, esc: esc,
        defaultSettings: defaultSettings,
        isReadyRow: isReadyRow,
        subRooms: subRooms,
        regColumns: regColumns,
        registeredYears: registeredYears,
        allRegYears: allRegYears,
        buildPlanRoom: buildPlanRoom,
        roomLevel: roomLevel,
        roomReason: roomReason,
        recommendMethod: recommendMethod,
        calcPlan: calcPlan,
        dashboardStats: dashboardStats,
        planSummary: planSummary
    };

    root.PlanCore = PlanCore;
    if (typeof module !== "undefined" && module.exports) module.exports = PlanCore;

})(typeof globalThis !== "undefined" ? globalThis : this);
