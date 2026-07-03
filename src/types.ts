export interface Mission {
  id: string;
  title: string;
  category: string;
  difficulty: string;
  description: string;
  context: string;
  requirements: string[];
}

export interface EvaluationResult {
  score_total: number;
  score_clarity: number;
  score_role: number;
  score_context: number;
  score_constraints: number;
  feedback_general: string;
  feedback_strengths: string[];
  feedback_improvements: string[];
  simulated_output: string;
  suggested_prompt: string;
}

export interface UserProgress {
  completedMissions: { [missionId: string]: number }; // missionId -> high score
  totalPoints: number;
  badges: string[];
}

export interface Lesson {
  id: string;
  title: string;
  icon: string;
  color: string;
  summary: string;
  sections: {
    title: string;
    content: string;
    exampleOk: string;
    exampleBetter: string;
  }[];
}
