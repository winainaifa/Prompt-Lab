import express from "express";
import path from "path";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Initialize Gemini API client
// Always use server-side for API keys
const apiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({
  apiKey: apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Mock database for standard lessons and missions
const MISSIONS = [
  {
    id: "summarization",
    title: "สรุปข้อมูลการแพทย์แสนซับซ้อน (Medical Summarization)",
    category: "สรุปความ (Summarization)",
    difficulty: "ง่าย (Easy)",
    description: "สรุปบทความวิจัยเกี่ยวกับการใช้ AI ในการแพทย์ให้อ่านง่ายสำหรับบุคคลทั่วไป โดยมีข้อจำกัดที่ท้าทาย",
    context: `บทความวิจัย: 'การพัฒนาระบบปัญญาประดิษฐ์ประมวลผลภาพถ่ายรังสีรวงอก (Chest X-ray) ด้วยโมเดล Deep Learning ชนิด Convolutional Neural Network (CNN) ร่วมกับการใช้เทคนิค Attention Mechanism ช่วยให้การคัดกรองรอยโรควัณโรคปอดมีอัตราความแม่นยำทางคลินิก (Sensitivity) สูงขึ้นร้อยละ 94.2 และความจำเพาะ (Specificity) อยู่ที่ร้อยละ 89.5 ซึ่งมากกว่าค่าเฉลี่ยของแพทย์รังสีวิทยาทั่วไปร้อยละ 5.3 ช่วยลดภาระงานและอัตราความล่าช้าในการวินิจฉัยโรคในโรงพยาบาลชุมชนห่างไกลได้อย่างมีนัยสำคัญ'`,
    requirements: [
      "กำหนดบทบาทให้ AI เป็น 'ผู้เชี่ยวชาญด้านการย่อยข้อมูลการแพทย์'",
      "สรุปข้อมูลออกมาเป็น '3 หัวข้อหลัก (Bullet points)' เท่านั้น",
      "ใช้ภาษาทางการแต่เข้าใจง่าย หลีกเลี่ยงศัพท์แพทย์ยากๆ (หรือถ้ามี ต้องอธิบายสั้นๆ)",
      "จำกัดความยาวผลลัพธ์รวมกัน 'ห้ามเกิน 100 คำ'"
    ]
  },
  {
    id: "tutor",
    title: "ติวเตอร์คณิตศาสตร์สำหรับเด็ก 10 ขวบ (Math Tutor for 10yo)",
    category: "การสวมบทบาท (Roleplay)",
    difficulty: "ปานกลาง (Medium)",
    description: "สร้าง prompt เพื่อให้ AI สวมบทบาทเป็นติวเตอร์คณิตศาสตร์ใจดี คอยสอนเรื่องเศษส่วนโดยห้ามบอกคำตอบตรงๆ",
    context: "โจทย์คำถาม: 'เศษส่วนคืออะไร? และทำไมครึ่งหนึ่งของพิซซ่าถาดใหญ่จึงมีจำนวนชิ้นหรือขนาดไม่เท่ากับครึ่งหนึ่งของพิซซ่าถาดเล็ก?'",
    requirements: [
      "กำหนดบทบาทให้ AI เป็น 'ติวเตอร์วิชาคณิตศาสตร์ที่ใจเย็น มีพลังบวก และชอบพูดคุยกับเด็กอายุ 10 ขวบ'",
      "ใช้การเปรียบเทียบเชิงอุปมาอุปไมย เช่น การตัดแบ่ง 'พิซซ่า' เพื่อให้เห็นภาพชัดเจน",
      "มีกฎเหล็ก (Constraint): 'ห้ามบอกคำตอบเฉลยโดยตรงทันที' ให้ถามคำถามปลายเปิดเพื่อกระตุ้นให้เด็กคิดตามต่อท้าย",
      "ใช้น้ำเสียงเป็นกันเอง สนุกสนาน และมีคำลงท้ายน่ารักๆ"
    ]
  },
  {
    id: "json_extraction",
    title: "ดึงข้อมูลจากข้อความดิบให้เป็นระเบียบ (JSON Data Extraction)",
    category: "การจัดรูปแบบข้อมูล (Data Formatting)",
    difficulty: "ยาก (Hard)",
    description: "เขียน prompt เพื่อแปลงข้อความแชทนัดหมายบริการลูกค้าที่รกรุงรังให้เป็นข้อมูล JSON Array ที่สะอาดและถูกต้อง",
    context: `ข้อความแชทดิบ: 'สวัสดีค่ะพี่สมชาย รบกวนจองคิวซ่อมแอร์หน่อยค่ะ สะดวกเป็นวันจันทร์หน้าเวลาบ่ายสองโมง ชื่อสมจิตรา บุญรักษา เบอร์โทร 081-234-5678 อีเมล somjitra.b@gmail.com นะคะ อ้อ อีกเคสของเพื่อนนิกาญจน์ เบอร์ 089-987-6543 อีเมล nikan.sweet@yahoo.com สะดวกวันพุธสิบโมงเช้าค่ะ ยี่ห้อไดกิ้นทั้งคู่เลยค่ะ ขอบคุณค่ะ'`,
    requirements: [
      "กำหนดบทบาทให้เป็น 'ผู้เชี่ยวชาญการสกัดข้อมูลระดับระบบหลังบ้าน'",
      "สกัดข้อมูลออกมาเป็น 'JSON Array ของ Object' เท่านั้น ห้ามเขียนอธิบายอย่างอื่น",
      "แต่ละ Object ต้องประกอบด้วย key ดังต่อไปนี้เท่านั้น: 'customerName', 'phoneNumber', 'email', 'bookingTime', 'airBrand'",
      "หากไม่มีข้อมูลใดๆ ให้ใส่ค่าเป็น null"
    ]
  },
  {
    id: "creative_brainstorm",
    title: "ระดมสมองแคมเปญการตลาดสายกวน (Sarcastic Marketing Brainstorm)",
    category: "งานสร้างสรรค์ (Creative)",
    difficulty: "ปานกลาง (Medium)",
    description: "คิดไอเดียแคมเปญการตลาดสุดปังสำหรับกระบอกน้ำรักษ์โลก โดยต้องสวมบทบาทเป็นผู้บริหารจอมประชดประชัน",
    context: "สินค้า: 'กระบอกน้ำเก็บอุณหภูมิทำจากเส้นใยข้าวโพดธรรมชาติ 100% ย่อยสลายได้ใน 6 เดือน แต่แข็งแรงทนทานตกไม่แตก'",
    requirements: [
      "กำหนดบทบาทเป็น 'ผู้อำนวยการฝ่ายสร้างสรรค์ที่ชอบใช้มุกตลกประชดประชัน (Sarcastic & Dry Humor)'",
      "นำเสนอแคมเปญการตลาดสุดแนวจำนวน '3 แคมเปญ'",
      "แต่ละแคมเปญต้องระบุ 'ชื่อแคมเปญ' และ 'สโลแกนเจ็บๆ กวนๆ ที่ส่อเสียดพฤติกรรมคนชอบทิ้งขยะ'",
      "จัดโครงสร้างข้อความให้อ่านง่าย มีหัวข้อชัดเจน"
    ]
  }
];

// POST API to evaluate the prompt
app.post("/api/evaluate", async (req, res) => {
  try {
    const { missionId, userPrompt, isFreeSandbox, targetGoal } = req.body;

    if (!userPrompt || userPrompt.trim() === "") {
      return res.status(400).json({ error: "กรุณากรอก Prompt ก่อนส่งประเมินผล" });
    }

    let missionContext = "";
    let missionRequirementsText = "";
    let missionTitle = "โหมดสนามเด็กเล่นอิสระ (Sandbox)";

    if (isFreeSandbox) {
      missionContext = `เป้าหมายของผู้ใช้: ต้องการเขียน Prompt สำหรับงานประเภท: ${targetGoal || "ทั่วไป"}`;
      missionRequirementsText = `ผู้ใช้ต้องการเขียน prompt ให้ได้ผลลัพธ์ที่ดีที่สุดสำหรับงานนี้`;
    } else {
      const mission = MISSIONS.find(m => m.id === missionId);
      if (!mission) {
        return res.status(404).json({ error: "ไม่พบภารกิจฝึกฝนที่ระบุ" });
      }
      missionTitle = mission.title;
      missionContext = `โจทย์/ข้อมูลดิบของภารกิจ:
${mission.context}`;
      missionRequirementsText = `ความต้องการของภารกิจ (เงื่อนไขบังคับ):
${mission.requirements.map((req, i) => `${i + 1}. ${req}`).join("\n")}`;
    }

    const evaluationSystemInstruction = `คุณคือ "ศาสตราจารย์ Prompt Engineering" ผู้เชี่ยวชาญการประเมิน วิเคราะห์ และปรับปรุง Prompt ระดับโลก 
หน้าที่ของคุณคือรับ "Prompt ที่ผู้ใช้เขียน" และประเมินผลตามเกณฑ์หลัก 4 ข้อ (ข้อละ 25 คะแนน รวม 100 คะแนนเต็ม) อย่างละเอียด เป็นกลาง และให้คำแนะนำภาษาไทยที่สร้างสรรค์และเข้าใจง่าย

เกณฑ์การประเมิน 4 ข้อ:
1. ความชัดเจนและเจตนา (Clarity & Intent) [25 คะแนน] - คำสั่งมีความเจาะจง ไม่คลุมเครือ ระบุสิ่งที่ต้องการชัดเจนหรือไม่
2. การสวมบทบาทหรือการกำหนดโทน (Role & Persona) [25 คะแนน] - มีการกำหนดตัวตน น้ำเสียง หรือมุมมองให้ AI แสดงออกอย่างเด่นชัดหรือไม่
3. บริบทและข้อมูลนำเข้า (Context & Input Data) [25 คะแนน] - มีการระบุข้อมูลป้อนเข้า หรือบริบทแวดล้อมเพื่อควบคุมขอบเขตของผลลัพธ์หรือไม่
4. ข้อจำกัดและการระบุรูปแบบผลลัพธ์ (Constraints & Output Format) [25 คะแนน] - มีการควบคุมความยาว รูปแบบที่ต้องการ (เช่น Bullet points, JSON, จำนวนคำ) และสิ่งที่ห้ามทำหรือไม่

นอกจากนี้ คุณต้องทำสิ่งต่อไปนี้:
1. เขียน "ผลลัพธ์จำลอง (Simulated Output)" ที่เป็นผลจากการที่ถ้านำ Prompt ของผู้ใช้ไปป้อนให้ AI จริงๆ จะได้ผลลัพธ์อย่างไร เพื่อให้ผู้ใช้มองเห็นจุดบกพร่องหรือความสำเร็จของ Prompt ตัวเองได้ทันที (หาก Prompt ของผู้ใช้ไม่มีข้อมูลดิบ ให้จำลองสถานการณ์ที่สอดคล้องกับโจทย์)
2. เขียน "Prompt ฉบับปรับปรุงแนะนำ (Suggested Prompt)" ที่เขียนตามหลัก Prompt Engineering ที่ถูกต้องสมบูรณ์แบบเพื่อเป็นตัวอย่างให้ผู้เรียนนำไปเปรียบเทียบศึกษา`;

    const modelPrompt = `กรุณาประเมิน Prompt ต่อไปนี้:

[ข้อมูลภารกิจ/โจทย์หลัก]
ชื่อภารกิจ: ${missionTitle}
${missionContext}

[ข้อกำหนดสำคัญที่ Prompt ของผู้ใช้ต้องมี]
${missionRequirementsText}

--------------------------------------------------
[PROMPT ที่ผู้ใช้ส่งเข้ามาวิเคราะห์]
"${userPrompt}"
--------------------------------------------------

โปรดประเมินผลและตอบกลับในรูปแบบ JSON ตามโครงสร้างที่เรากำหนดไว้เท่านั้น โดยรายละเอียดคำแนะนำทั้งหมดต้องเป็น "ภาษาไทย"`;

    // Configure schema for structured evaluation
    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        score_total: {
          type: Type.INTEGER,
          description: "คะแนนรวมทั้งหมด (คะแนนเต็ม 100) ซึ่งคำนวณจากผลรวมของเกณฑ์ทั้ง 4 ข้อ"
        },
        score_clarity: {
          type: Type.INTEGER,
          description: "คะแนนด้านความชัดเจนและเจตนา (เต็ม 25)"
        },
        score_role: {
          type: Type.INTEGER,
          description: "คะแนนด้านการสวมบทบาทหรือการกำหนดโทน (เต็ม 25)"
        },
        score_context: {
          type: Type.INTEGER,
          description: "คะแนนด้านบริบทและข้อมูลนำเข้า (เต็ม 25)"
        },
        score_constraints: {
          type: Type.INTEGER,
          description: "คะแนนด้านข้อจำกัดและการระบุรูปแบบผลลัพธ์ (เต็ม 25)"
        },
        feedback_general: {
          type: Type.STRING,
          description: "คำวิจารณ์วิเคราะห์ภาพรวมของ Prompt ของผู้ใช้อย่างสร้างสรรค์และเป็นมิตร (ภาษาไทย)"
        },
        feedback_strengths: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "รายการจุดเด่นของ Prompt นี้ เช่น ข้อดีหรือจุดที่ทำได้ดีตามข้อกำหนด (ภาษาไทย)"
        },
        feedback_improvements: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "รายการจุดที่ควรปรับปรุงหรือสิ่งที่ยังขาดหายไปใน Prompt นี้ เพื่อให้ได้ผลลัพธ์ที่ดีขึ้น (ภาษาไทย)"
        },
        simulated_output: {
          type: Type.STRING,
          description: "จำลองผลลัพธ์ที่ได้รับจริงจาก Prompt ของผู้ใช้ หากเขียน Prompt ไม่ดีผลลัพธ์ก็น่าจะยังไม่สมบูรณ์ แต่ถ้าเขียนดีผลลัพธ์จะดีเลิศ (ภาษาไทย)"
        },
        suggested_prompt: {
          type: Type.STRING,
          description: "เขียนตัวอย่าง Prompt ที่สมบูรณ์แบบและทรงพลังตามเกณฑ์ Prompt Engineering ทั้งหมด เพื่อเป็นแนวทางเรียนรู้ที่ดีที่สุดให้กับผู้ใช้ (ภาษาไทย)"
        }
      },
      required: [
        "score_total",
        "score_clarity",
        "score_role",
        "score_context",
        "score_constraints",
        "feedback_general",
        "feedback_strengths",
        "feedback_improvements",
        "simulated_output",
        "suggested_prompt"
      ]
    };

    // Make server-side call using gemini-3.5-flash
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: modelPrompt,
      config: {
        systemInstruction: evaluationSystemInstruction,
        responseMimeType: "application/json",
        responseSchema: responseSchema,
        temperature: 0.7
      }
    });

    const resultText = response.text || "{}";
    const parsedResult = JSON.parse(resultText.trim());

    res.json({
      success: true,
      data: parsedResult
    });

  } catch (error: any) {
    console.error("Evaluation error:", error);
    res.status(500).json({
      success: false,
      error: error?.message || "เกิดข้อผิดพลาดในการประเมินผลด้วยปัญญาประดิษฐ์"
    });
  }
});

// Get list of missions
app.get("/api/missions", (req, res) => {
  res.json({
    success: true,
    missions: MISSIONS
  });
});

// Vite and static file routing and start server
async function start() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Prompt Lab Server] running on http://localhost:${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err);
});
