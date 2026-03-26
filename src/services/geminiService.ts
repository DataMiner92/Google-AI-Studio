import { GoogleGenAI, Type } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY || "";
if (!apiKey) {
  console.error("GEMINI_API_KEY is missing. Please set it in the environment variables.");
}
const ai = new GoogleGenAI({ apiKey });

const withRetry = async <T>(fn: () => Promise<T>, retries = 3, delay = 1000): Promise<T> => {
  try {
    return await fn();
  } catch (error: any) {
    if (retries > 0 && isRateLimitError(error)) {
      console.warn(`Rate limit hit, retrying in ${delay}ms... (${retries} retries left)`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return withRetry(fn, retries - 1, delay * 2);
    }
    throw error;
  }
};

export const isRateLimitError = (error: any) => {
  if (!error) return false;
  // Handle both standard Error objects and the specific JSON error structure from the SDK
  const message = error.message || "";
  const status = error.status || "";
  const code = error.error?.code || error.code || "";
  const errorStatus = error.error?.status || "";
  
  const errorStr = JSON.stringify(error).toLowerCase();
  
  return (
    message.includes('429') ||
    message.toLowerCase().includes('quota') ||
    status === 'RESOURCE_EXHAUSTED' ||
    code === 429 ||
    code === '429' ||
    errorStatus === 'RESOURCE_EXHAUSTED' ||
    errorStr.includes('resource_exhausted') ||
    errorStr.includes('quota exceeded')
  );
};

export const geminiService = {
  async matchJob(
    learnerSkills: string[], 
    learnerInterests: string[], 
    learnerLevel: string, 
    learnerExp: number,
    learnerCerts: string[],
    jobRequirements: string[], 
    jobLevel: string,
    jobExp: number,
    jobCerts: string[]
  ) {
    return withRetry(async () => {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Match this learner profile with this job posting:
        
        Learner Profile:
        - Skills: [${learnerSkills.join(", ")}]
        - Interests: [${learnerInterests.join(", ")}]
        - Skilling Level: ${learnerLevel}
        - Years of Experience: ${learnerExp}
        - Certifications: [${learnerCerts.join(", ")}]
        
        Job Requirements:
        - Required Skills: [${jobRequirements.join(", ")}]
        - Required Skilling Level: ${jobLevel}
        - Required Years of Experience: ${jobExp}
        - Required Certifications: [${jobCerts.join(", ")}]
        
        Provide a match score (0-100) and a brief justification. Consider that:
        1. Direct skill matches are high priority.
        2. Years of experience should be close to or exceed requirements.
        3. Certifications are strong indicators of specialized knowledge.
        4. The learner's level should ideally meet or exceed the job's required level.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: { type: Type.NUMBER },
              justification: { type: Type.STRING }
            },
            required: ["score", "justification"]
          }
        }
      });
      return JSON.parse(response.text);
    });
  },

  async suggestCourses(
    learnerSkills: string[], 
    learnerInterests: string[], 
    targetJobRequirements: string[], 
    availableCourses: { id: string, title: string, description: string }[]
  ) {
    return withRetry(async () => {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Based on the learner's profile and the requirements of potential jobs, suggest the most relevant courses from the available list.
        
        Learner Profile:
        - Skills: [${learnerSkills.join(", ")}]
        - Interests: [${learnerInterests.join(", ")}]
        
        Target Job Requirements (Skills & Certifications):
        - [${targetJobRequirements.join(", ")}]
        
        Available Courses:
        ${availableCourses.map(c => `- ${c.title}: ${c.description} (ID: ${c.id})`).join("\n")}
        
        Provide a list of recommended course IDs and a brief reason why each is recommended for this learner's career path.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    courseId: { type: Type.STRING },
                    reason: { type: Type.STRING }
                  },
                  required: ["courseId", "reason"]
                }
              }
            },
            required: ["recommendations"]
          }
        }
      });
      return JSON.parse(response.text);
    });
  },

  async generateCareerRoadmap(
    learnerSkills: string[], 
    learnerInterests: string[], 
    targetJob: { title: string, requiredSkills: string[], requiredCertifications?: string[] },
    availableCourses: { id: string, title: string, description: string }[]
  ) {
    return withRetry(async () => {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Create a step-by-step career roadmap for a learner to reach their target job.
        
        Learner Profile:
        - Current Skills: [${learnerSkills.join(", ")}]
        - Interests: [${learnerInterests.join(", ")}]
        
        Target Job:
        - Title: ${targetJob.title}
        - Required Skills: [${targetJob.requiredSkills.join(", ")}]
        - Required Certifications: [${(targetJob.requiredCertifications || []).join(", ")}]
        
        Available Courses:
        ${availableCourses.map(c => `- ${c.title}: ${c.description} (ID: ${c.id})`).join("\n")}
        
        Provide a roadmap with 3-5 milestones. Each milestone should have a title, description, and optionally a recommended course ID from the list.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              roadmap: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    milestoneTitle: { type: Type.STRING },
                    description: { type: Type.STRING },
                    recommendedCourseId: { type: Type.STRING }
                  },
                  required: ["milestoneTitle", "description"]
                }
              }
            },
            required: ["roadmap"]
          }
        }
      });
      return JSON.parse(response.text);
    });
  },

  async generateSurveyQuestions(topic: string, type: string) {
    return withRetry(async () => {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Generate 5 survey questions for a ${type} survey about ${topic}. Each question should have a text and a type (text, rating, multiple-choice).`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                text: { type: Type.STRING },
                type: { type: Type.STRING, enum: ["text", "rating", "multiple-choice"] },
                options: { type: Type.ARRAY, items: { type: Type.STRING } }
              },
              required: ["text", "type"]
            }
          }
        }
      });
      return JSON.parse(response.text);
    });
  },

  async analyzeLaborTrends(skills: string[]) {
    return withRetry(async () => {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Analyze labor market trends for these skills: [${skills.join(", ")}]. Provide a detailed report including:
        1. A summary of current demand.
        2. Emerging roles in the tech sector.
        3. Critical skill gaps.
        4. A list of 5 trending tech jobs with their estimated year-over-year growth percentage.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING, description: "A detailed summary of current demand in Markdown format." },
              emergingRoles: { type: Type.ARRAY, items: { type: Type.STRING }, description: "List of emerging roles." },
              skillGaps: { type: Type.ARRAY, items: { type: Type.STRING }, description: "List of critical skill gaps." },
              trendingJobs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    growth: { type: Type.NUMBER, description: "Year-over-year growth percentage." }
                  },
                  required: ["title", "growth"]
                }
              }
            },
            required: ["summary", "emergingRoles", "skillGaps", "trendingJobs"]
          }
        }
      });
      return JSON.parse(response.text);
    });
  },

  async generateText(prompt: string, systemInstruction?: string) {
    return withRetry(async () => {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          systemInstruction: systemInstruction,
        },
      });
      return response.text;
    });
  }
};
