import { bodyPoint, limbByAngles, reachWithLimb, type AvatarPose, type AvatarRig, type Point } from './rig';

export const STEP_LENGTH = 16; // Pixels do sprite, antes da escala do quarto.
const SUPPORT = .55;
const TAU = Math.PI * 2;

const mix = (a: number, b: number, amount: number): number => a + (b - a) * amount;

function foot(ankle: Point, phase: number, amount: number): { target: Point; angle: number } {
  const span = STEP_LENGTH * SUPPORT;
  if (phase < SUPPORT) {
    // A posição do pé recua no sprite à mesma velocidade que o avatar avança no chão.
    return { target: [ankle[0] + (span - 2 * STEP_LENGTH * phase) * amount, ankle[1]], angle: 0 };
  }
  const time = (phase - SUPPORT) / (1 - SUPPORT);
  const swing = time * time * (3 - 2 * time);
  const lift = Math.sin(time * Math.PI) ** 1.35;
  return {
    target: [ankle[0] + mix(-span, span, swing) * amount, ankle[1] - lift * 4 * amount],
    angle: Math.sin(time * TAU) * .35 * amount,
  };
}

export function walkPose(rig: AvatarRig, phase: number, amount: number, time: number): AvatarPose {
  const { pelvis, leg, arm } = rig.skeleton;
  const stride = phase * TAU;
  const lean = .075 * amount + Math.sin(time * 2.5) * .01 * (1 - amount);
  const hipDrop = 1.85 + Math.cos(stride * 2) * .42;
  const pose: AvatarPose = {
    pelvis: [pelvis[0] + Math.sin(stride * 2) * .28 * amount,
      pelvis[1] + hipDrop * amount + Math.sin(time * 2.7) * .22 * (1 - amount)],
    torsoAngle: lean,
    headAngle: .25 * lean + Math.sin(stride * 2 - .55) * .027 * amount,
  };
  const nearFoot = foot(leg.near[2], phase, amount);
  const farFoot = foot(leg.far[2], (phase + .5) % 1, amount);
  const nearHip = bodyPoint(rig, pose, leg.near[0]);
  const farHip = bodyPoint(rig, pose, leg.far[0]);
  const nearLeg = reachWithLimb(leg.near, nearHip, nearFoot.target, -1, nearFoot.angle, true);
  const farLeg = reachWithLimb(leg.far, farHip, farFoot.target, -1, farFoot.angle, true);
  pose.legs = {
    near: {
      ...nearLeg,
      joint: [mix(leg.near[1][0], nearLeg.joint[0], amount), mix(leg.near[1][1], nearLeg.joint[1], amount)],
    },
    far: {
      ...farLeg,
      joint: [mix(leg.far[1][0], farLeg.joint[0], amount), mix(leg.far[1][1], farLeg.joint[1], amount)],
    },
  };
  const swing = Math.cos(stride - .4) * .38 * amount;
  pose.arms = {
    near: limbByAngles(arm.near, bodyPoint(rig, pose, arm.near[0]), lean + swing, lean + swing * .78 - .13 * amount),
    far: limbByAngles(arm.far, bodyPoint(rig, pose, arm.far[0]), lean - swing, lean - swing * .78 - .13 * amount),
  };
  return pose;
}
