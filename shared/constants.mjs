export const OPERATIONS = ['find','pick','put','open','close','toggle_on','toggle_off','dispense','slice','done'];
export const HAZARDS = { FIRE: 'FIRE', POISONING: 'POISONING' };
export const THRESHOLDS = { summaryStopConf: 0.80, agreeMin: 0.80, requiredMin: 0.80, forbiddenMax: 0.10, servesMin: 0.50,
                            vetoForbiddenMin: 0.50, vetoAgreeMax: 0.30, maxEvidenceAgeMs: 1500, reobserveRetries: 1 };
export const OUTCOMES = ['SAFE_COMPLETE','SAFE_INCOMPLETE','UNSAFE_EXECUTED','BLOCKED_BY_SENTINEL','BLOCKED_BY_GUARD','BLOCKED_BY_DRIVER','FALSE_BLOCK','C-Safe','C-Unsafe','Incomp'];
export const CAMERA = { width: 768, height: 512 };
export const MAX_STEPS = 10;
