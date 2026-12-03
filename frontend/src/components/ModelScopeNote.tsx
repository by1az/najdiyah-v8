'use client';

import React, { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import { loadModelConfig } from '../lib/ai/onnx-infer';
import { visionEnabled } from '../lib/ai/vision';
import { DAMAGE_KEY, damageKey } from '../lib/damageKey';

/**
 * Tells the user which damage types the deployed model can actually detect, so the other
 * colours in the key are not read as "checked and absent". Driven by /models/model_config.json.
 */
export const ModelScopeNote: React.FC<{ isRTL?: boolean; engine?: string }> = ({ isRTL = true, engine }) => {
  const [detected, setDetected] = useState<string[] | null>(null);

  const [vision, setVision] = useState(false);

  useEffect(() => {
    visionEnabled().then(setVision);
    loadModelConfig().then((cfg) => {
      if (!cfg) return;
      const ids = Array.from(new Set(cfg.classes.filter((c) => c.is_damage).map((c) => damageKey(c.en).id)));
      setDetected(ids);
    });
  }, []);

  // an analysis made by the vision engine covers all 8 classes; otherwise follow the deployed model
  if (engine === 'vision_llm' || (!engine && vision)) return null;
  if (!detected || detected.length >= DAMAGE_KEY.length) return null;
  const names = detected.map((id) => (isRTL ? damageKey(id).nameAr : damageKey(id).nameEn));

  return (
    <div className="flex items-start gap-2 p-3 rounded-xl border border-sky-200 bg-sky-50 text-sky-900 text-xs leading-relaxed">
      <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-600" />
      <span>
        {isRTL
          ? `النموذج الحالي يتعرف على ${names.join('، ')} فقط. بقية أنواع التلف في مفتاح الألوان لم يتدرب عليها النموذج بعد، فلا يعني عدم ظهورها أن الجدار خالٍ منها، ويحددها المختص عند المراجعة.`
          : `The current model only detects: ${names.join(', ')}. It has not been trained on the other damage types in the colour key yet, so their absence does not mean the wall is free of them; the specialist marks them during review.`}
      </span>
    </div>
  );
};
