import { combineConsiderations, curveLogistic, curvePolynomial } from './ai/UtilityMath';
import type { JobCategory, TaskItem, TaskType } from './types';

const TASK_META: Record<TaskType, { category: JobCategory; workTicks: number }> = {
  chop_tree: { category: 'gather', workTicks: 18 },
  mine_ore: { category: 'gather', workTicks: 24 },
  harvest_wheat: { category: 'farm', workTicks: 12 },
  gather_berry: { category: 'gather', workTicks: 10 },
  explore_ruin: { category: 'gather', workTicks: 28 },
  EXPLORE: { category: 'gather', workTicks: 1 },
  build_wall: { category: 'build', workTicks: 14 },
  build_door: { category: 'build', workTicks: 12 },
  build_floor: { category: 'build', workTicks: 10 },
  build_road: { category: 'build', workTicks: 10 },
  build_bridge: { category: 'build', workTicks: 14 },
  build_bed: { category: 'build', workTicks: 16 },
  build_crate: { category: 'build', workTicks: 14 },
  build_fence: { category: 'build', workTicks: 8 },
  build_torch: { category: 'build', workTicks: 8 },
  build_flower_pot: { category: 'build', workTicks: 8 },
  build_oven: { category: 'build', workTicks: 18 },
  build_smelter: { category: 'build', workTicks: 18 },
  build_anvil: { category: 'build', workTicks: 16 },
  build_watchtower: { category: 'build', workTicks: 24 },
  build_outpost: { category: 'build', workTicks: 20 },
  build_blast_furnace: { category: 'build', workTicks: 28 },
  build_watermill: { category: 'build', workTicks: 26 },
  build_covenant_hall: { category: 'build', workTicks: 36 },
  plant_wheat: { category: 'farm', workTicks: 12 },
  plant_tree: { category: 'gather', workTicks: 10 },
  cook_bread: { category: 'cook', workTicks: 14 },
  SMELT_IRON: { category: 'build', workTicks: 20 },
  CRAFT_TOOL: { category: 'build', workTicks: 22 },
  deconstruct: { category: 'build', workTicks: 12 },
  remove_floor: { category: 'build', workTicks: 10 },
};

export class TaskManager {
  private readonly tasks = new Map<string, TaskItem>();
  private nextId = 1;

  public enqueueTask(type: TaskType, targetX: number, targetY: number): TaskItem | null {
    for (const existing of this.tasks.values()) {
      if (existing.targetX === targetX && existing.targetY === targetY) {
        return null;
      }
    }
    const meta = TASK_META[type];
    const id = `task_${this.nextId++}`;
    const item: TaskItem = {
      id,
      type,
      category: meta.category,
      targetX,
      targetY,
      workTicksRequired: meta.workTicks,
      progressTicks: 0,
      assignedTo: null,
    };
    this.tasks.set(id, item);
    return item;
  }

  public cancelAtTile(targetX: number, targetY: number): TaskItem | null {
    for (const [id, task] of this.tasks.entries()) {
      if (task.targetX === targetX && task.targetY === targetY) {
        this.tasks.delete(id);
        return task;
      }
    }
    return null;
  }

  public claimNearestTask(
    villagerId: string,
    priorities: Record<JobCategory, boolean>,
    vx: number,
    vy: number,
    outpostFocus?: { x: number; y: number; radius: number } | null,
    utilityCtx?: {
      skills: Record<JobCategory, number>;
      isLowFood: boolean;
      isPreWinter: boolean;
      isLowIron: boolean;
      isSevereStorm: boolean;
      lastTaskCategory?: JobCategory | null;
    }
  ): TaskItem | null {
    let bestLocal: TaskItem | null = null;
    let bestLocalScore = -Infinity;
    let bestGlobal: TaskItem | null = null;
    let bestGlobalScore = -Infinity;

    for (const task of this.tasks.values()) {
      if (task.assignedTo !== null) continue;
      if (!priorities[task.category]) continue;
      const dist = Math.hypot(task.targetX + 0.5 - vx, task.targetY + 0.5 - vy);

      if (utilityCtx?.isSevereStorm && dist > 12) {
        continue;
      }

      // 1. Urgency consideration [0..1]
      let urgencyNorm = 0.45;
      if (task.type === 'cook_bread') urgencyNorm = utilityCtx?.isLowFood ? 0.98 : 0.55;
      else if (task.type === 'harvest_wheat') urgencyNorm = utilityCtx?.isPreWinter ? 0.92 : 0.52;
      else if (task.type === 'SMELT_IRON') urgencyNorm = utilityCtx?.isLowIron ? 0.78 : 0.48;
      else if (task.type === 'plant_tree') urgencyNorm = 0.62;
      else if (task.type === 'build_flower_pot' || task.type === 'build_fence') urgencyNorm = 0.18;

      // 2. Distance consideration via inverse polynomial curve [0.05..1]
      const distFactor = Math.max(0.05, curvePolynomial(Math.min(1, dist / 90), 1.4, true));

      // 3. Skill affinity via logistic curve [0.25..1]
      const skillLvl = utilityCtx?.skills[task.category] ?? 0;
      const skillFactor = Math.max(0.25, curveLogistic(Math.min(1, skillLvl / 12), 5, 0.35));

      let score = combineConsiderations([urgencyNorm, distFactor, skillFactor]);
      if (utilityCtx?.lastTaskCategory && utilityCtx.lastTaskCategory === task.category) {
        score *= 1.25; // Hysteresis momentum bonus
      }

      if (outpostFocus) {
        const oDist = Math.hypot(task.targetX + 0.5 - outpostFocus.x, task.targetY + 0.5 - outpostFocus.y);
        if (oDist <= outpostFocus.radius && score > bestLocalScore) {
          bestLocalScore = score;
          bestLocal = task;
        }
      }
      if (score > bestGlobalScore) {
        bestGlobalScore = score;
        bestGlobal = task;
      }
    }

    const chosen = bestLocal ?? bestGlobal;
    if (chosen) {
      chosen.assignedTo = villagerId;
    }
    return chosen;
  }

  public getTask(taskId: string): TaskItem | null {
    return this.tasks.get(taskId) ?? null;
  }

  public releaseTask(taskId: string): void {
    const task = this.tasks.get(taskId);
    if (task) {
      task.assignedTo = null;
    }
  }

  public removeTask(taskId: string): void {
    this.tasks.delete(taskId);
  }

  public clearAll(): void {
    this.tasks.clear();
  }

  public getAllTasks(): readonly TaskItem[] {
    return Array.from(this.tasks.values());
  }

  public getCount(): number {
    return this.tasks.size;
  }
}
