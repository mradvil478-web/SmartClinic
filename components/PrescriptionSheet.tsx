"use client";
import { prescriptionMedicineDisplayName } from "@/lib/medicine-display";
import { prescriptionPatientFields, prescriptionConsultWeight } from "@/lib/prescription-patient-fields";
import { groupPrescriptionDurations } from "@/lib/prescription-duration-groups";

/* The ordonnance — the sheet that leaves the printer.
   It is not the screen's prescription card printed out: it is the practice's own pad, rebuilt to the
   sheet it was measured from (an A5 ordonnance, 559.37 × 793.7 px at 96 dpi), so a doctor who prints
   a prescription gets the paper the cabinet hands over. Every number below is a measurement off
   that pad — a baseline, a rule, a bar — and the pad is set in Arimo, Arial's metric twin, because
   the original is Arial and the two lay out identically.

   It is rendered into a portal on <body>, so the print stylesheet can take the whole app off the
   page and leave nothing but the sheet. */

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { PRESCRIPTION_IMAGE_LAYOUT } from "@/lib/prescription-layout";
import type { Consult, PrescriptionSetup } from "@/lib/dashboard-context";
import {
  type Practice,
  type Patient,
  type PatientFile,
  type Souche,
} from "@/lib/mock-data";
import {
  familyFirst,
  padAge,
  padDate,
  padSupply,
  prescriptionNumber,
} from "@/lib/format";

/** The pad: A5, in the units the browser lays out in — 1 px = 1/96 in. */
const PAGE = { width: 559.37, height: 793.7 };
/** The larger paper, and the √2 the same pad takes to fill it (A5 and A4 differ by 0.4% on
    the short side, so the sheet is centred rather than stretched). */
const A4 = { width: 793.7, height: 1122.52 };
const A4_SCALE = Math.SQRT2;

/** The content column: the pad's 33.92 px margin on both sides. */
const LEFT = 33.92;
const RIGHT = 525.44;
const WIDTH = RIGHT - LEFT;

/** Arimo's vertical metrics, in em: they place the baseline inside the line box. */
const ASCENT = 0.9053;
const DESCENT = 0.2119;

/** Chromium sets type a shade high and rounds the baseline to the whole pixel; this is the
    difference measured between the sheet's baselines and the pad's, in px. */
const BASELINE_NUDGE = 0.48;

/** the top of a text block whose first baseline sits at `baseline`; `nudge` is that block's own
    half-pixel, for the blocks whose whole-pixel baseline would otherwise round the wrong way */
const topFor = (
  baseline: number,
  size: number,
  lineHeight = size * 1.117,
  nudge = BASELINE_NUDGE,
) =>
  baseline +
  nudge -
  ((lineHeight - (ASCENT + DESCENT) * size) / 2 + ASCENT * size);

/** One of the pad's dashed rules: a hairline of hairline dashes across the content column. */
function DashedRule({
  top,
  width,
  height,
  colour,
}: {
  top: number;
  width: number;
  height: number;
  colour: string;
}) {
  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      style={{ position: "absolute", left: 33.98, top, overflow: "visible" }}
    >
      <line
        x1={0}
        y1={height / 2}
        x2={width}
        y2={height / 2}
        stroke={colour}
        strokeWidth={height}
        strokeDasharray={RULE_DASH}
      />
    </svg>
  );
}

/** The inks of the pad. */
const INK = {
  name: "#0a1e30",
  title: "#1f4b6e",
  cabinet: "#1a3550",
  speciality: "#2c4058",
  bullet: "#4a7a9e",
  pill: "#2e6a9e",
  rule: "#000000",
  dashed: "#aaaaaa",
  bar: "#a0bbd6",
  posology: "#555555",
};

/** Grey ink: the pad's blues taken to their own luminance, the way a monochrome print would show
    them — the sheet stays vector, which a CSS filter would not (it would rasterise the page). */
const grey = (colour: string) => {
  const n = parseInt(colour.slice(1), 16);
  const y = Math.round(
    0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255),
  );
  return `rgb(${y} ${y} ${y})`;
};

/** the pad's dash patterns: 3.05 px of ink and 1.92 px of air on the rules, 1.12 px dots 0.88 px
    apart on the leader. Drawn as vectors — a gradient would be quantised by the printer. */
const RULE_DASH = "3.05 1.92";
const LEADER_DASH = "1.12 0.88";

type Props = {
  consult: Consult;
  patient: Patient;
  file?: PatientFile;
  paper: "A5" | "A4";
  ink: "gray" | "colour";
  letterhead: Pick<PrescriptionSetup, "headerImage" | "footerImage">;
  /** the letterhead: the cabinet's own details, as edited in Settings */
  cabinet: Practice;
  /** one of the three copies of a psychotropic ordonnance: the same pad, on its own paper */
  souche?: Souche;
  groupDurations?: boolean;
  patientFields?: {sex:boolean; address:boolean; weight:boolean};
  /** the last of the set, so nothing is broken after it */
  last?: boolean;
};

export function PrescriptionSheet({
  consult,
  patient,
  file,
  paper,
  ink,
  letterhead,
  cabinet,
  souche,
  last,
  groupDurations = false,
  patientFields,
}: Props) {
  const serial =
    consult.serial !== undefined ? prescriptionNumber(consult.serial) : "";
  const age = padAge(file?.born, consult.date);
  /* Préférences du médecin ; à défaut, les trois informations sont imprimées. */
  const enabled = patientFields ?? { sex: true, address: true, weight: true };
  const {sex, address} = prescriptionPatientFields(file, enabled);
  const weight = prescriptionConsultWeight(consult.vitals.weight, enabled.weight);
  /* the portal has no server half: the sheet exists once the window is in the browser */
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  /* grey or colour: the same pad, in the ink the practice prints with */
  const pad: typeof INK =
    ink === "gray"
      ? {
          name: grey(INK.name),
          title: grey(INK.title),
          cabinet: grey(INK.cabinet),
          speciality: grey(INK.speciality),
          bullet: grey(INK.bullet),
          pill: grey(INK.pill),
          rule: INK.rule,
          dashed: grey(INK.dashed),
          bar: grey(INK.bar),
          posology: INK.posology,
        }
      : INK;

  let printedIndex = 0;
  const groups = groupPrescriptionDurations(consult.meds, groupDurations).map(group => ({...group, rows: group.lines.map(med => ({med, number: ++printedIndex}))}));

  const sheet = (
    <div
      className="print-sheet"
      /* which paper this is: the pad, or one of the three souches. Both are always on the page —
         the print stylesheet takes only the one that was asked for */
      data-print-mode={souche ? "souches" : "plain"}
      style={{
        width: paper === "A4" ? A4.width : PAGE.width,
        height: paper === "A4" ? A4.height : PAGE.height,
        /* a souche is printed on its own tinted stock; the plain sheet is white */
        background: souche?.paper ?? "#fff",
        position: "relative",
        /* one page per copy: the next exemplaire starts on the next sheet */
        breakAfter: last ? undefined : "page",
        pageBreakAfter: last ? undefined : "always",
        breakInside: "avoid",
        printColorAdjust: "exact",
        WebkitPrintColorAdjust: "exact",
      }}
    >
      <style>{`@page { size: ${paper}; margin: 0; }`}</style>
      <div
        data-pad
        style={{
          position: "relative",
          width: PAGE.width,
          height: PAGE.height,
          transform:
            paper === "A4"
              ? `translateX(${(A4.width - PAGE.width * A4_SCALE) / 2}px) scale(${A4_SCALE})`
              : undefined,
          transformOrigin: "top left",
          color: "#000",
          fontFamily: '"Arimo", Arial, Helvetica, sans-serif',
        }}
      >
        {/* ---------------------------------------------------------------- the cabinet's letterhead */}
        <img data-letterhead-image="header" src={letterhead.headerImage} alt="" style={{position:"absolute", left:33, top:PRESCRIPTION_IMAGE_LAYOUT.header.top, width:PRESCRIPTION_IMAGE_LAYOUT.header.width, height:PRESCRIPTION_IMAGE_LAYOUT.header.height, objectFit:"contain", filter: ink === "gray" ? "grayscale(1)" : undefined}} />

        {/* ---------------------------------------------------------------- whose ordonnance this is */}
        <div
          style={{
            position: "absolute",
            left: LEFT,
            top: topFor(163.75, 17.45, undefined, 1.48),
            width: WIDTH,
            textAlign: "center",
            fontSize: 17.45,
            lineHeight: `${17.45 * 1.117}px`,
            fontWeight: 700,
            letterSpacing: 0.73,
            color: "#000",
          }}
        >
          ORDONNANCE {serial}
        </div>

        <div
          style={{
            position: "absolute",
            left: LEFT,
            top: topFor(191.9, 14.09),
            width: WIDTH,
            fontSize: 14.09,
            lineHeight: `${14.09 * 1.117}px`,
            color: "#000",
          }}
        >
          <span style={{ fontWeight: 700 }}>Patient :</span>{" "}
          {familyFirst(patient.name)}
          {age ? `, ${age}` : ""}
          {/* a pad is dated from where it is written: "Alger, le 19 octobre 2026" */}
          <span style={{ float: "right" }}>
            {cabinet.city.trim() ? `${cabinet.city.trim()}, le ` : "Date : "}
            {padDate(consult.date)}
          </span>
        </div>

        {/* Patient fields and prescription lines flow together so long addresses do not overlap. */}
        <div style={{position:"absolute", left:LEFT, top:topFor(217.9, 14.09), width:WIDTH, fontSize:14.09, lineHeight:`${14.09 * 1.117}px`, color:"#000"}}>
          <div style={{display:"flex", flexWrap:"wrap", alignItems:"baseline", justifyContent:"space-between", gap:"2px 12px", minHeight:14.09 * 1.117}}>
            {sex && <span data-prescription-patient-sex><strong>Sexe :</strong> {sex}</span>}
            {weight && <span data-prescription-patient-weight><strong>Poids :</strong> {weight} kg</span>}
            {address && <span data-prescription-patient-address style={{marginLeft:"auto", minWidth:0, maxWidth:sex || weight ? 320 : "100%", textAlign:"right", overflowWrap:"anywhere", whiteSpace:"pre-wrap"}}><strong>Adresse :</strong> {address}</span>}
          </div>
          <div aria-hidden="true" style={{borderBottom:"1px dashed #aaa", marginTop:1}} />
          <ol style={{margin:"10px 0 0", padding:0, listStyle:"none", display:"flex", flexDirection:"column", gap:8}}>
          {groups.map(group => (
            <li key={group.rows[0].med.id} data-prescription-duration-group={group.sharedQsp || undefined} style={{display:"flex", alignItems:"stretch", gap:5}}>
              <div style={{minWidth:0, flex:"1 1 0%", display:"flex", flexDirection:"column", gap:8}}>
                {group.rows.map(({med, number}) => <div key={med.id} data-prescription-line>
                  <div style={{display:"flex",alignItems:"baseline",gap:5,fontSize:13.19,lineHeight:`${13.19 * 1.117}px`,fontWeight:700,color:"#000"}}>
                    <span style={{width:10.86,flex:"none"}}>{number}.</span>
                    <span data-prescription-medicine-name style={{flex:"0 1 auto",minWidth:0,overflowWrap:"anywhere"}}>{prescriptionMedicineDisplayName(med.name,med.medicineId)}</span>
                    {!group.sharedQsp && <><span style={{flex:"1 1 0%",alignSelf:"baseline",minWidth:0,height:1.12,lineHeight:0,transform:"translateY(1.86px)"}}><svg aria-hidden="true" width="100%" height={1.12} style={{display:"block"}}><line x1={0} y1={0.56} x2="100%" y2={0.56} stroke={pad.dashed} strokeWidth={1.12} strokeDasharray={LEADER_DASH} /></svg></span><span style={{whiteSpace:"nowrap"}}>{padSupply(med.quantity)}</span></>}
                  </div>
                  {med.posology && <div style={{marginTop:5.91,fontSize:13.19,lineHeight:`${13.19 * 1.117}px`,color:pad.posology,whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{med.posology}</div>}
                </div>)}
              </div>
              {group.sharedQsp && <div style={{display:"flex",alignItems:"center",position:"relative",paddingLeft:18,flex:"none"}}><svg aria-hidden="true" width="13" height="100%" viewBox="0 0 16 100" preserveAspectRatio="none" style={{position:"absolute",left:0,top:0,height:"100%",minHeight:32}}><path d="M1 1 C10 1 10 8 10 15 L10 38 C10 46 12 49 15 50 C12 51 10 54 10 62 L10 85 C10 92 10 99 1 99" fill="none" stroke="#000" strokeWidth="1.2" vectorEffect="non-scaling-stroke" /></svg><span style={{fontSize:13.19,fontWeight:700,whiteSpace:"nowrap"}}>{group.sharedQsp}</span></div>}
            </li>
          ))}
          </ol>
        </div>

        {/* ---------------------------------------------------------------- the foot of the pad */}
        <img data-letterhead-image="footer" src={letterhead.footerImage} alt="" style={{position:"absolute", left:33, top:PRESCRIPTION_IMAGE_LAYOUT.footer.top, width:PRESCRIPTION_IMAGE_LAYOUT.footer.width, height:PRESCRIPTION_IMAGE_LAYOUT.footer.height, objectFit:"contain", filter: ink === "gray" ? "grayscale(1)" : undefined}} />
      </div>
    </div>
  );

  return createPortal(sheet, document.body);
}
