import Tesseract from 'tesseract.js';

let worker: Tesseract.Worker | null = null;

/**
 * 初始化 OCR Worker
 */
async function initWorker() {
  if (!worker) {
    // chi_sim: 简体中文, eng: 英文
    worker = await Tesseract.createWorker('chi_sim+eng', 1, {
      logger: (info) => {
        // 仅在开发环境打印进度
        if (process.env.NODE_ENV === 'development') {
          console.log('OCR Progress:', info);
        }
      },
      errorHandler: (err) => console.error('OCR Error:', err),
    });
    
    // 设置识别参数
    await worker.setParameters({
      // 假设是单统一文本块，或者使用自动分段
      tessedit_pageseg_mode: Tesseract.PSM.AUTO,
    });
  }
  return worker;
}

/**
 * 识别图片中的文字
 * @param imageData - base64 格式的图片数据
 * @returns 识别出的文字内容
 */
export async function recognizeText(imageData: string): Promise<string> {
  try {
    // 1. 图像预处理
    const processedImage = await preprocessImage(imageData);
    
    // 2. 初始化 Worker
    const w = await initWorker();
    
    // 3. 执行识别
    const result = await w.recognize(processedImage);
    
    // 4. 清理识别结果
    let text = result.data.text
      .replace(/\r\n/g, '\n')
      // 去除多余的空行
      .replace(/\n\s*\n/g, '\n')
      // 去除字之间的空格（针对中文），但保留英文单词间的空格
      // 这是一个简单的正则，去除中文字符之间的空格
      .replace(/([\u4e00-\u9fa5])\s+([\u4e00-\u9fa5])/g, '$1$2')
      .trim();

    console.log('OCR 原始结果:', text);
    return text || '未能识别出文字内容';
  } catch (error) {
    console.error('OCR 识别失败:', error);
    // 如果预处理后的图片失败，尝试用原图再试一次
    try {
      const w = await initWorker();
      const result = await w.recognize(imageData);
      return result.data.text || '未能识别出文字内容';
    } catch (retryError) {
      throw new Error('文字识别失败，请重试');
    }
  }
}

/**
 * 终止 OCR Worker
 */
export async function terminateWorker() {
  if (worker) {
    await worker.terminate();
    worker = null;
  }
}

/**
 * 预处理图片以提高识别率
 * @param imageData - base64 格式的图片数据
 * @returns 处理后的图片数据
 */
export function preprocessImage(imageData: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        reject(new Error('无法创建 Canvas 上下文'));
        return;
      }

      // 放大图片以提高清晰度 (2倍)
      const scale = 2;
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;

      // 使用高质量插值
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      
      // 绘制放大后的图片
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // 获取图像数据
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      // 图像增强算法
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        // 1. 灰度化 (Luminosity method)
        let gray = 0.21 * r + 0.72 * g + 0.07 * b;

        // 2. 增加对比度
        // 简单的线性对比度拉伸
        const contrast = 1.2; // 对比度系数
        gray = (gray - 128) * contrast + 128;
        
        // 截断值
        if (gray < 0) gray = 0;
        if (gray > 255) gray = 255;

        // 3. 简单的二值化 (可选，这里选择仅增强对比度和灰度，交给 Tesseract 内部处理二值化通常更好)
        // 如果图片背景复杂，二值化可能丢失细节。保持灰度通常更稳妥。
        // data[i] = gray > 160 ? 255 : (gray < 80 ? 0 : gray); // 简单的阈值处理
        
        // 仅应用灰度和对比度
        data[i] = gray;     // R
        data[i + 1] = gray; // G
        data[i + 2] = gray; // B
        // Alpha 保持不变
      }

      ctx.putImageData(imageData, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };

    img.onerror = () => reject(new Error('图片加载失败'));
    img.src = imageData;
  });
}
