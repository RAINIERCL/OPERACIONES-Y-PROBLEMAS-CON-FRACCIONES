import { GroundingResult, GeneratedProblem, ProblemImageCategory } from "../types";
import cakeImg from "../src/assets/images/problem_cake_1798345187318.jpg";
import chocolateImg from "../src/assets/images/problem_chocolate_1798345187253.jpg";
import pizzaImg from "../src/assets/images/problem_pizza_1798345187513.jpg";
import carpentryImg from "../src/assets/images/problem_carpentry_1798345187393.jpg";
import waterTankImg from "../src/assets/images/problem_water_tank_1798345188723.jpg";
import runningImg from "../src/assets/images/problem_running_1798345188620.jpg";

export const PROBLEM_IMAGES: Record<ProblemImageCategory, string> = {
  cake: cakeImg,
  chocolate: chocolateImg,
  pizza: pizzaImg,
  carpentry: carpentryImg,
  water_tank: waterTankImg,
  running: runningImg,
};

export const getProblemImage = (problem: {
  topic?: string;
  story?: string;
  imageCategory?: ProblemImageCategory;
}): string => {
  if (problem.imageCategory && PROBLEM_IMAGES[problem.imageCategory]) {
    return PROBLEM_IMAGES[problem.imageCategory];
  }

  const text = `${problem.topic || ""} ${problem.story || ""}`.toLowerCase();

  if (/(pastel|torta|tarta|cumpleaños|reposter|galleta|azúcar|azucar|harina|bizcocho|cupcake|postre|receta)/.test(text)) {
    return cakeImg;
  }
  if (/(chocolate|tableta|cacao|bombón|bombon|turrón|turron|dulce|caramelo|barra)/.test(text)) {
    return chocolateImg;
  }
  if (/(pizza|rebanada|pepperoni|queso|lasaña|lasagna|comida|cena|sandía|sandia|fruta|manzana|naranja)/.test(text)) {
    return pizzaImg;
  }
  if (/(madera|tabla|carpint|repisa|sierra|listón|liston|cuerda|soga|tela|sastre|costura|cinta|metro|cortar|largo)/.test(text)) {
    return carpentryImg;
  }
  if (/(agua|tanque|tinaco|alberca|litro|cubeta|balde|vaso|taza|jugo|leche|botella|refresco|pintura|galón|galon|llenar|derram|líquid|liquid)/.test(text)) {
    return waterTankImg;
  }
  if (/(corr|distancia|kilómetro|kilometro|pista|camin|bicicleta|bici|carrera|atleta|viaje|carretera|camino|terreno|jardín|jardin|huerto)/.test(text)) {
    return runningImg;
  }

  return cakeImg;
};

// --- 30 LOCAL FALLBACK PROBLEMS (Instant Load, Zero Repeats, Matching Illustrations) ---
export const FALLBACK_PROBLEMS: GeneratedProblem[] = [
  // --- CAKE (5) ---
  {
    topic: "Pastel de Cumpleaños",
    imageCategory: "cake",
    operation: "addition",
    story: "En el cumpleaños de Sofía se repartió 1/4 del pastel a sus amigos y 2/8 a su familia. ¿Qué fracción del pastel se comieron en total?",
    fractions: [{ num: 1, den: 4 }, { num: 2, den: 8 }]
  },
  {
    topic: "Pastel de Tres Leches",
    imageCategory: "cake",
    operation: "mixed",
    story: "Había un pastel completo de tres leches (1/1) y en la cena se comieron 3/6. ¿Qué fracción del pastel sobró?",
    fractions: [{ num: 1, den: 1 }, { num: -3, den: 6 }]
  },
  {
    topic: "Harina para Galletas",
    imageCategory: "cake",
    operation: "addition",
    story: "Para hornear galletas se mezcló 2/3 de taza de harina de trigo y 1/6 de taza de harina de avena. ¿Cuánta harina se usó en total?",
    fractions: [{ num: 2, den: 3 }, { num: 1, den: 6 }]
  },
  {
    topic: "Receta de Pastelillos",
    imageCategory: "cake",
    operation: "multiplication",
    story: "Una receta lleva 4/5 de taza de azúcar, pero Valeria solo quiere preparar la mitad (1/2) de la receta. ¿Cuánta azúcar necesita?",
    fractions: [{ num: 1, den: 2 }, { num: 4, den: 5 }]
  },
  {
    topic: "Repostería Escolar",
    imageCategory: "cake",
    operation: "division",
    story: "En el taller de repostería tienen 3/4 de kilo de betún y cada pastelito usa 1/8 de kilo. ¿Cuántos pastelitos alcanzan a decorar?",
    fractions: [{ num: 3, den: 4 }, { num: 1, den: 8 }]
  },

  // --- CHOCOLATE (5) ---
  {
    topic: "Barra de Chocolate",
    imageCategory: "chocolate",
    operation: "mixed",
    story: "Tenías una barra entera de chocolate (1/1) y compartiste 3/8 con tus compañeros. ¿Qué fracción de chocolate te queda?",
    fractions: [{ num: 1, den: 1 }, { num: -3, den: 8 }]
  },
  {
    topic: "Tableta Compartida",
    imageCategory: "chocolate",
    operation: "addition",
    story: "Diego comió 1/6 de una tableta de chocolate y su hermana comió 2/6. ¿Qué fracción de la tableta comieron entre los dos?",
    fractions: [{ num: 1, den: 6 }, { num: 2, den: 6 }]
  },
  {
    topic: "Chocolate con Almendras",
    imageCategory: "chocolate",
    operation: "multiplication",
    story: "Queda 2/3 de una barra de chocolate con almendras. Si Luis se come 3/4 de lo que queda, ¿qué fracción de la barra original comió?",
    fractions: [{ num: 3, den: 4 }, { num: 2, den: 3 }]
  },
  {
    topic: "Reparto de Chocolates",
    imageCategory: "chocolate",
    operation: "division",
    story: "Camila tiene 5/6 de una barra gigante de chocolate y la parte en trozos de 1/6 para sus amigos. ¿Cuántos trozos obtiene?",
    fractions: [{ num: 5, den: 6 }, { num: 1, den: 6 }]
  },
  {
    topic: "Dulces de Cacao",
    imageCategory: "chocolate",
    operation: "mixed",
    story: "Una caja trae 7/8 de kilo de chocolate y se usaron 1/4 de kilo para fundir. ¿Qué fracción de kilo quedó en la caja?",
    fractions: [{ num: 7, den: 8 }, { num: -1, den: 4 }]
  },

  // --- PIZZA (5) ---
  {
    topic: "Pizza Familiar",
    imageCategory: "pizza",
    operation: "addition",
    story: "Marta comió 1/2 de la pizza de pepperoni y su hermano comió 1/4. ¿Cuánta pizza comieron en total?",
    fractions: [{ num: 1, den: 2 }, { num: 1, den: 4 }]
  },
  {
    topic: "Noche de Pizza",
    imageCategory: "pizza",
    operation: "mixed",
    story: "En una reunión había 5/6 de pizza y los amigos se comieron 1/3. ¿Qué fracción de pizza quedó al final?",
    fractions: [{ num: 5, den: 6 }, { num: -1, den: 3 }]
  },
  {
    topic: "Rebanadas de Queso",
    imageCategory: "pizza",
    operation: "addition",
    story: "Andrés comió 2/8 de una pizza de queso y Paula comió 3/8. ¿Qué fracción de la pizza comieron juntos?",
    fractions: [{ num: 2, den: 8 }, { num: 3, den: 8 }]
  },
  {
    topic: "Pizza Vegetariana",
    imageCategory: "pizza",
    operation: "multiplication",
    story: "Sobra 3/4 de una pizza vegetariana y Mateo se lleva 2/3 de ese sobrante para mañana. ¿Qué fracción de la pizza entera se lleva?",
    fractions: [{ num: 2, den: 3 }, { num: 3, den: 4 }]
  },
  {
    topic: "Porciones de Pizza",
    imageCategory: "pizza",
    operation: "division",
    story: "Queda 1/2 de una pizza grande y se quiere dividir en porciones de 1/8 cada una. ¿Cuántas porciones saldrán?",
    fractions: [{ num: 1, den: 2 }, { num: 1, den: 8 }]
  },

  // --- CARPENTRY (5) ---
  {
    topic: "Carpintería",
    imageCategory: "carpentry",
    operation: "multiplication",
    story: "Un carpintero tiene una tabla de 3/4 de metro. Necesita usar la mitad (1/2) de esa tabla para una repisa. ¿Cuánto mide el pedazo que usará?",
    fractions: [{ num: 1, den: 2 }, { num: 3, den: 4 }]
  },
  {
    topic: "Unión de Tablas",
    imageCategory: "carpentry",
    operation: "addition",
    story: "En el taller unieron una tabla de 1/3 de metro con otra de 1/6 de metro. ¿Qué longitud total lograron?",
    fractions: [{ num: 1, den: 3 }, { num: 1, den: 6 }]
  },
  {
    topic: "Corte de Madera",
    imageCategory: "carpentry",
    operation: "mixed",
    story: "Un listón de madera mide 5/6 de metro y se le corta 1/2 metro para un marco. ¿Qué fracción de metro queda del listón?",
    fractions: [{ num: 5, den: 6 }, { num: -1, den: 2 }]
  },
  {
    topic: "Repisas Iguales",
    imageCategory: "carpentry",
    operation: "division",
    story: "Se tiene una tabla de 4/5 de metro y se quieren cortar piezas de 1/5 de metro cada una. ¿Cuántas piezas se obtienen?",
    fractions: [{ num: 4, den: 5 }, { num: 1, den: 5 }]
  },
  {
    topic: "Listón de Tela",
    imageCategory: "carpentry",
    operation: "division",
    story: "Una costurera tiene 6/8 de metro de listón y necesita tiras de 3/8 de metro para unos moños. ¿Cuántos moños podrá hacer?",
    fractions: [{ num: 6, den: 8 }, { num: 3, den: 8 }]
  },

  // --- WATER TANK (5) ---
  {
    topic: "Tanque de Agua",
    imageCategory: "water_tank",
    operation: "mixed",
    story: "El tanque de agua estaba lleno (1/1). Durante la mañana se gastó 1/3 del agua. ¿Qué fracción del tanque queda llena?",
    fractions: [{ num: 1, den: 1 }, { num: -1, den: 3 }]
  },
  {
    topic: "Receta de Azúcar",
    imageCategory: "water_tank",
    operation: "division",
    story: "Tienes 3/4 de taza de agua con azúcar y quieres dividirla en porciones de 1/8 de taza para una receta. ¿Cuántas porciones te salen?",
    fractions: [{ num: 3, den: 4 }, { num: 1, den: 8 }]
  },
  {
    topic: "Llenado de Tinaco",
    imageCategory: "water_tank",
    operation: "addition",
    story: "Un tinaco se llenó 2/5 en la mañana y 1/5 por la tarde. ¿Qué fracción del tinaco quedó llena en total?",
    fractions: [{ num: 2, den: 5 }, { num: 1, den: 5 }]
  },
  {
    topic: "Jarra de Jugo",
    imageCategory: "water_tank",
    operation: "multiplication",
    story: "Una jarra está llena hasta 4/5 de su capacidad y se sirve 1/2 del jugo que contiene en vasos. ¿Qué fracción de la jarra se sirvió?",
    fractions: [{ num: 1, den: 2 }, { num: 4, den: 5 }]
  },
  {
    topic: "Riego del Jardín",
    imageCategory: "water_tank",
    operation: "mixed",
    story: "Una cisterna tenía 7/10 de agua y se usaron 2/5 para regar el jardín escolar. ¿Qué fracción de agua quedó en la cisterna?",
    fractions: [{ num: 7, den: 10 }, { num: -2, den: 5 }]
  },

  // --- RUNNING (5) ---
  {
    topic: "Distancia Corrida",
    imageCategory: "running",
    operation: "addition",
    story: "Juan corrió 1/3 de kilómetro el lunes y 2/5 de kilómetro el martes. ¿Qué fracción de kilómetro corrió en total?",
    fractions: [{ num: 1, den: 3 }, { num: 2, den: 5 }]
  },
  {
    topic: "Pista de Atletismo",
    imageCategory: "running",
    operation: "mixed",
    story: "Una atleta debe completar 9/10 de kilómetro y ya recorrió 3/10. ¿Qué fracción de kilómetro le falta por correr?",
    fractions: [{ num: 9, den: 10 }, { num: -3, den: 10 }]
  },
  {
    topic: "Paseo en Bicicleta",
    imageCategory: "running",
    operation: "addition",
    story: "Por la mañana pedaleaste 1/4 de ruta y por la tarde 1/2 de la ruta. ¿Qué fracción de la ruta recorriste en total?",
    fractions: [{ num: 1, den: 4 }, { num: 1, den: 2 }]
  },
  {
    topic: "Entrenamiento Escolar",
    imageCategory: "running",
    operation: "multiplication",
    story: "La pista mide 3/5 de kilómetro y Carlos corre 2/3 de vuelta para calentar. ¿Qué fracción de kilómetro recorrió en el calentamiento?",
    fractions: [{ num: 2, den: 3 }, { num: 3, den: 5 }]
  },
  {
    topic: "Carrera de Relevos",
    imageCategory: "running",
    operation: "division",
    story: "Un equipo debe cubrir 4/6 de kilómetro y cada corredor avanza 2/6 de kilómetro. ¿Cuántos corredores necesitan?",
    fractions: [{ num: 4, den: 6 }, { num: 2, den: 6 }]
  }
];

export const getRandomLocalProblem = (excludeTopics: string[] = []): GeneratedProblem => {
  const excludedSet = new Set(excludeTopics.map((t) => t.toLowerCase()));
  const available = FALLBACK_PROBLEMS.filter(
    (p) => !excludedSet.has(p.topic.toLowerCase())
  );
  const pool = available.length > 0 ? available : FALLBACK_PROBLEMS;
  return pool[Math.floor(Math.random() * pool.length)];
};

async function parseJsonSafely<T>(response: Response): Promise<T | null> {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    return null;
  }
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

/**
 * Standard Chat with Tutor via server API
 */
export const sendChatMessage = async (
  history: { role: string; parts: { text: string }[] }[],
  newMessage: string,
  useThinking: boolean = false
): Promise<string> => {
  try {
    const response = await fetch("/api/gemini/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ history, newMessage, useThinking }),
    });

    const data = await parseJsonSafely<{ text?: string; error?: string }>(response);
    if (!response.ok || !data) {
      return data?.error || "Ocurrió un error al conectar con el profesor IA.";
    }
    return data.text || "Lo siento, tuve un problema pensando en eso.";
  } catch (error) {
    console.error("Chat Error:", error);
    return "Ocurrió un error al conectar con el profesor IA.";
  }
};

/**
 * Generate Unique Application Problem via server API
 */
export const generateApplicationProblem = async (previousTopics: string[]): Promise<GeneratedProblem | null> => {
  try {
    const response = await fetch("/api/gemini/problem", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ previousTopics }),
    });

    if (!response.ok) {
      return null;
    }

    const data = await parseJsonSafely<{ problem?: GeneratedProblem }>(response);
    return data?.problem || null;
  } catch (error) {
    console.error("Problem Generation Error:", error);
    return null;
  }
};

/**
 * Quick Explanation via server API
 */
export const getQuickDefinition = async (term: string): Promise<string> => {
  try {
    const response = await fetch("/api/gemini/definition", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ term }),
    });
    if (!response.ok) return "";
    const data = await parseJsonSafely<{ text?: string }>(response);
    return data?.text || "";
  } catch {
    return "";
  }
};

/**
 * Solve Math from Image (Vision) via server API
 */
export const solveMathFromImage = async (base64Image: string): Promise<string> => {
  try {
    const response = await fetch("/api/gemini/vision", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ base64Image }),
    });
    const data = await parseJsonSafely<{ text?: string; error?: string }>(response);
    if (!response.ok || !data) {
      return data?.error || "Error analizando la imagen.";
    }
    return data.text || "No pude leer la imagen claramente.";
  } catch (error) {
    console.error("Vision Error:", error);
    return "Error analizando la imagen.";
  }
};

/**
 * Grounded Search (Search & Maps) via server API
 */
export const searchRealWorldContext = async (
  query: string,
  location?: GeolocationCoordinates
): Promise<{ text: string; sources: GroundingResult[] }> => {
  try {
    const response = await fetch("/api/gemini/grounding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query,
        location: location
          ? { latitude: location.latitude, longitude: location.longitude }
          : undefined,
      }),
    });
    const data = await parseJsonSafely<{
      text?: string;
      error?: string;
      sources?: GroundingResult[];
    }>(response);
    if (!response.ok || !data) {
      return { text: data?.error || "Error buscando información actualizada.", sources: [] };
    }
    return {
      text: data.text || "No encontré información.",
      sources: Array.isArray(data.sources) ? data.sources : [],
    };
  } catch (error) {
    console.error("Grounding Error:", error);
    return { text: "Error buscando información actualizada.", sources: [] };
  }
};