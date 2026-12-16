import { RELIQ_LETTERS_PATH, RELIQ_Q_PATH } from "@/lib/brand-reliq-logo-paths";

/** The Q's own box inside the full logo's 279 x 79 artwork. */
const Q_VIEWBOX = "211 1 69 77";

/** The RELIQ logo on student screens: the full logo in landscape, just the Q when the screen is upright.
 * Real artwork paths only (never redrawn). Each caller sizes both marks and says when each shows;
 * the defaults switch on orientation alone. */
export default function ReliqStudentLogo({
  qColor,
  fullClassName = "portrait:hidden",
  qClassName = "hidden portrait:block",
}: {
  qColor: string;
  fullClassName?: string;
  qClassName?: string;
}) {
  return (
    <>
      <svg viewBox="0 0 279 79" className={fullClassName} role="img" aria-label="RELIQ">
        <path fill="#fff" d={RELIQ_LETTERS_PATH} />
        <path fill={qColor} d={RELIQ_Q_PATH} />
      </svg>
      <svg viewBox={Q_VIEWBOX} className={qClassName} role="img" aria-label="RELIQ">
        <path fill={qColor} d={RELIQ_Q_PATH} />
      </svg>
    </>
  );
}
