import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import type { LevelsData, LevelData, AnchorPoint } from './types';

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3003;

app.use(cors());
app.use(express.json());

const DATA_DIR = path.resolve(process.cwd(), 'data');
const LEVELS_FILE = path.join(DATA_DIR, 'levels.json');

function loadLevels(): LevelsData {
  try {
    const raw = fs.readFileSync(LEVELS_FILE, 'utf-8');
    return JSON.parse(raw) as LevelsData;
  } catch (err) {
    console.error('Failed to load levels:', err);
    return { levels: [] };
  }
}

function saveLevels(data: LevelsData): boolean {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(LEVELS_FILE, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Failed to save levels:', err);
    return false;
  }
}

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b > 0.0001) {
    const t = b;
    b = a % b;
    a = t;
  }
  return a;
}

function isIntegerMultiple(f1: number, f2: number): [number, number] | null {
  const maxF = Math.max(f1, f2);
  const minF = Math.min(f1, f2);
  if (minF < 0.0001) return null;

  const ratio = maxF / minF;
  const rounded = Math.round(ratio);

  if (rounded >= 1 && Math.abs(ratio - rounded) < 0.02) {
    return f1 >= f2 ? [rounded, 1] : [1, rounded];
  }

  return null;
}

function getSimpleRatio(f1: number, f2: number, maxDenom: number = 10): [number, number] | null {
  const maxF = Math.max(f1, f2);
  const minF = Math.min(f1, f2);
  if (minF < 0.0001) return null;

  const ratio = maxF / minF;

  for (let denom = 1; denom <= maxDenom; denom++) {
    const numer = ratio * denom;
    const rounded = Math.round(numer);
    if (Math.abs(numer - rounded) < 0.02 && rounded <= maxDenom && rounded > 0) {
      return f1 >= f2 ? [rounded, denom] : [denom, rounded];
    }
  }

  return null;
}

function validateLevels(data: LevelsData): void {
  let errors: string[] = [];

  for (const level of data.levels) {
    const anchorMap = new Map<string, AnchorPoint>();
    for (const ap of level.anchorPoints) {
      anchorMap.set(ap.id, ap);
    }

    for (let i = 0; i < level.edges.length; i++) {
      const edge = level.edges[i];
      const from = anchorMap.get(edge.from);
      const to = anchorMap.get(edge.to);

      if (!from || !to) {
        errors.push(`关卡${level.id} edge#${i}: 找不到锚点 ${edge.from} 或 ${edge.to}`);
        continue;
      }

      const f1 = from.frequency;
      const f2 = to.frequency;
      const multiple = isIntegerMultiple(f1, f2);
      if (!multiple) {
        errors.push(
          `关卡${level.id} edge#${i} (${edge.from}→${edge.to}): ` +
          `频率 ${f1}Hz 与 ${f2}Hz 不满足严格整数倍关系`
        );
        continue;
      }

      const [expA, expB] = edge.frequencyRatio;
      if (expB !== 1 && expA !== 1) {
        errors.push(
          `关卡${level.id} edge#${i} (${edge.from}→${edge.to}): ` +
          `frequencyRatio [${expA},${expB}] 不是严格整数倍格式 (N:1 或 1:N)`
        );
      }

      const matchesExpected =
        (multiple[0] === expA && multiple[1] === expB) ||
        (multiple[0] === expB && multiple[1] === expA);
      if (!matchesExpected) {
        errors.push(
          `关卡${level.id} edge#${i} (${edge.from}→${edge.to}): ` +
          `实际整数比 ${multiple[0]}:${multiple[1]} 与预设 [${expA},${expB}] 不一致`
        );
      }
    }
  }

  if (errors.length > 0) {
    console.error('\n⚠️  关卡数据校验失败（频率规则：严格整数倍 N:1 或 1:N）:');
    for (const e of errors) {
      console.error('  • ' + e);
    }
    console.error('');
  } else {
    console.log('✅ 所有关卡星脉频率校验通过（均为严格整数倍）');
  }
}

app.get('/api/levels', (_req, res) => {
  const data = loadLevels();
  res.json({
    success: true,
    total: data.levels.length,
    levels: data.levels.map((l: LevelData) => ({
      id: l.id,
      name: l.name,
      creatureName: l.creatureName
    }))
  });
});

app.get('/api/levels/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const data = loadLevels();
  const level = data.levels.find((l: LevelData) => l.id === id);

  if (!level) {
    res.status(404).json({
      success: false,
      error: `Level ${id} not found`
    });
    return;
  }

  res.json({
    success: true,
    level
  });
});

app.get('/api/levels/:id/verify', (req, res) => {
  const id = parseInt(req.params.id);
  const edgeParam = req.query.edge as string;

  if (!edgeParam) {
    res.status(400).json({
      success: false,
      error: 'Missing edge parameter'
    });
    return;
  }

  const [from, to] = edgeParam.split('-');
  if (!from || !to) {
    res.status(400).json({
      success: false,
      error: 'Invalid edge format, expected from-to'
    });
    return;
  }

  const data = loadLevels();
  const level = data.levels.find((l: LevelData) => l.id === id);

  if (!level) {
    res.status(404).json({
      success: false,
      error: `Level ${id} not found`
    });
    return;
  }

  const fromPoint = level.anchorPoints.find(p => p.id === from);
  const toPoint = level.anchorPoints.find(p => p.id === to);

  if (!fromPoint || !toPoint) {
    res.json({
      success: true,
      valid: false,
      reason: 'Unknown anchor point'
    });
    return;
  }

  const f1 = fromPoint.frequency;
  const f2 = toPoint.frequency;
  const integerMultiple = isIntegerMultiple(f1, f2);
  const simpleRatio = getSimpleRatio(f1, f2);
  const isHarmonic = integerMultiple !== null;

  const definedEdge = level.edges.find(
    e => (e.from === from && e.to === to) || (e.from === to && e.to === from)
  );
  const isDefinedEdge = definedEdge !== undefined;

  const expectedRatio = definedEdge ? definedEdge.frequencyRatio : null;

  res.json({
    success: true,
    valid: isDefinedEdge && isHarmonic,
    isHarmonic,
    isDefinedEdge,
    frequencies: {
      [from]: f1,
      [to]: f2
    },
    ratio: integerMultiple,
    actualRatio: simpleRatio,
    expectedRatio,
    names: {
      [from]: fromPoint.name ?? from,
      [to]: toPoint.name ?? to
    },
    fromId: from,
    toId: to
  });
});

app.post('/api/levels', (req, res) => {
  const newLevel = req.body as LevelData;

  if (!newLevel.id || !newLevel.anchorPoints || !newLevel.edges) {
    res.status(400).json({
      success: false,
      error: 'Invalid level data'
    });
    return;
  }

  const data = loadLevels();
  const existing = data.levels.findIndex(l => l.id === newLevel.id);

  if (existing >= 0) {
    data.levels[existing] = newLevel;
  } else {
    data.levels.push(newLevel);
  }

  if (saveLevels(data)) {
    res.json({
      success: true,
      level: newLevel
    });
  } else {
    res.status(500).json({
      success: false,
      error: 'Failed to save level'
    });
  }
});

app.get('/api/health', (_req, res) => {
  const data = loadLevels();
  res.json({
    success: true,
    status: 'running',
    port: PORT,
    levelsLoaded: data.levels.length
  });
});

app.listen(PORT, '0.0.0.0', () => {
  const data = loadLevels();
  validateLevels(data);
  console.log(`\n✨ 星座游戏服务器启动成功`);
  console.log(`📡 服务地址: http://localhost:${PORT}`);
  console.log(`📊 健康检查: http://localhost:${PORT}/api/health`);
  console.log(`🎮 关卡数量: ${data.levels.length}\n`);
});
