"use client";

import { Compass, Globe2 } from "lucide-react";
import { useRouter } from "next/navigation";
import CanonicalStudentAvatar from "@/components/avatar/CanonicalStudentAvatar";
import FinishStage from "@/components/finish/FinishStage";
import { FinishActions, FinishExplorer, FinishKicker, FinishLine, FinishMedal, FinishTitle } from "@/components/finish/FinishParts";
import { getRealmDefinition, type CanonicalRealmId } from "@/lib/realms/realm-registry";
import { realm3DWorldHref } from "@/lib/world3d/return-context";

/**
 * The end of a Level 7 or 8 pre-test, or a passed Level 7 post-test, for every realm: a celebration in the
 * realm and its next step (the Expedition at this level, or Level 8 after a Level 7 pass). The teacher still
 * sees every answer; the child sees what comes next.
 */
export default function ExtensionTestFinish({
  realm,
  level,
  form,
  result,
}: {
  realm: CanonicalRealmId;
  level: 7 | 8;
  form: "pretest" | "posttest";
  /** The post-test result, when there is one (pre-tests show the explorer, not a score). */
  result?: { score: number; total: number; percentage: number } | null;
}) {
  const router = useRouter();
  const realmName = getRealmDefinition(realm).name;
  const passedPost = form === "posttest" && Boolean(result);
  const nextLevel = passedPost && level === 7 ? 8 : level;
  const title = passedPost ? `Level ${level} mastered!` : `Your Level ${level} adventure is ready!`;
  const line = passedPost
    ? `${realmName}, Level ${level}. Level ${nextLevel} is open.`
    : `Your answers are saved, so your ${realmName} lessons start in the right place.`;
  const goNext = () => router.push(realm3DWorldHref(realm, `Year ${nextLevel}`));
  return (
    <FinishStage
      realmId={realm}
      levelLabel={`Level ${level} ${form === "pretest" ? "pre-test" : "post-test"}`}
      tone={passedPost ? "best" : "win"}
      speech={`${title} ${line} Press Continue to go to Level ${nextLevel}.`}
    >
      <div className="grid w-full max-w-[1120px] items-center gap-8 md:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] md:gap-10">
        <div className="flex flex-col items-center gap-4">
          {passedPost && result ? (
            <FinishMedal percent={result.percentage} score={result.score} total={result.total} size={240} />
          ) : (
            <FinishExplorer><CanonicalStudentAvatar height={280} /></FinishExplorer>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div><FinishKicker icon={Compass}>{passedPost ? "POST-TEST PASSED" : "PRE-TEST DONE"}</FinishKicker></div>
          <FinishTitle>{title}</FinishTitle>
          <FinishLine>{line}</FinishLine>
          <FinishActions
            delay={1}
            primary={{ label: "Continue", detail: `${realmName} · Level ${nextLevel}`, onClick: goNext }}
            secondary={[{ label: "My world", icon: Globe2, onClick: () => router.push("/world") }]}
          />
        </div>
      </div>
    </FinishStage>
  );
}
