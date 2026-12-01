import type { Question } from '../types';

// Bài tập minh họa theo chủ đề GDPT 2018; không thay thế ngân hàng đề đầy đủ.
export const MULTI_SUBJECT_QUESTIONS: Question[] = [];
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_phys10",
  "subjectId": "phys10",
  "grade": 10,
  "chapterNumber": 1,
  "topicName": "Chuyển động thẳng đều",
  "questionType": "SHORT_ANSWER",
  "difficultyTier": 2,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": true,
  "numericRules": [
    {
      "varName": "a",
      "min": 2,
      "max": 12,
      "mustBeInteger": true
    },
    {
      "varName": "b",
      "min": 2,
      "max": 5,
      "mustBeInteger": true
    }
  ],
  "contentTemplate": "Vật chuyển động đều với tốc độ {{a}} m/s trong {{b}} s. Quãng đường đi được (m) là bao nhiêu?",
  "answerFormula": "a*b",
  "numericTolerance": 0.01,
  "explanationText": "Quãng đường bằng tốc độ nhân thời gian: s = v × t.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_phys11",
  "subjectId": "phys11",
  "grade": 11,
  "chapterNumber": 1,
  "topicName": "Định luật Ohm",
  "questionType": "SHORT_ANSWER",
  "difficultyTier": 2,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": true,
  "numericRules": [
    {
      "varName": "a",
      "min": 2,
      "max": 12,
      "mustBeInteger": true
    },
    {
      "varName": "b",
      "min": 2,
      "max": 5,
      "mustBeInteger": true
    }
  ],
  "contentTemplate": "Điện trở {{a}} ohm có dòng điện {{b}} A chạy qua. Hiệu điện thế (V) là bao nhiêu?",
  "answerFormula": "a*b",
  "numericTolerance": 0.01,
  "explanationText": "Định luật Ohm: U = I × R.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_phys12",
  "subjectId": "phys12",
  "grade": 12,
  "chapterNumber": 1,
  "topicName": "Dao động điều hòa",
  "questionType": "SHORT_ANSWER",
  "difficultyTier": 2,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": true,
  "numericRules": [
    {
      "varName": "a",
      "min": 2,
      "max": 12,
      "mustBeInteger": true
    },
    {
      "varName": "b",
      "min": 2,
      "max": 5,
      "mustBeInteger": true
    }
  ],
  "contentTemplate": "Vật dao động có biên độ {{a}} cm và tần số góc {{b}} rad/s. Tốc độ cực đại (cm/s) là bao nhiêu?",
  "answerFormula": "a*b",
  "numericTolerance": 0.01,
  "explanationText": "Tốc độ cực đại v_max = omega × A.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_chem10",
  "subjectId": "chem10",
  "grade": 10,
  "chapterNumber": 1,
  "topicName": "Mol và khối lượng",
  "questionType": "SHORT_ANSWER",
  "difficultyTier": 2,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": true,
  "numericRules": [
    {
      "varName": "a",
      "min": 2,
      "max": 12,
      "mustBeInteger": true
    },
    {
      "varName": "b",
      "min": 2,
      "max": 5,
      "mustBeInteger": true
    }
  ],
  "contentTemplate": "Có {{a}} mol khí oxygen O2, khối lượng mol 32 g/mol. Khối lượng (g) là bao nhiêu?",
  "answerFormula": "a*32",
  "numericTolerance": 0.01,
  "explanationText": "Khối lượng m = n × M; M(O2) = 32 g/mol.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_chem11",
  "subjectId": "chem11",
  "grade": 11,
  "chapterNumber": 1,
  "topicName": "Cân bằng hóa học",
  "questionType": "SHORT_ANSWER",
  "difficultyTier": 2,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": true,
  "numericRules": [
    {
      "varName": "a",
      "min": 2,
      "max": 12,
      "mustBeInteger": true
    },
    {
      "varName": "b",
      "min": 2,
      "max": 5,
      "mustBeInteger": true
    }
  ],
  "contentTemplate": "Trong bình {{b}} L chứa {{a}} mol N2 tại cân bằng. Nồng độ N2 (mol/L) là bao nhiêu?",
  "answerFormula": "a/b",
  "numericTolerance": 0.01,
  "explanationText": "Nồng độ mol của một chất tại cân bằng: C = n/V.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_chem12",
  "subjectId": "chem12",
  "grade": 12,
  "chapterNumber": 1,
  "topicName": "Polymer",
  "questionType": "SHORT_ANSWER",
  "difficultyTier": 2,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": true,
  "numericRules": [
    {
      "varName": "a",
      "min": 2,
      "max": 12,
      "mustBeInteger": true
    },
    {
      "varName": "b",
      "min": 2,
      "max": 5,
      "mustBeInteger": true
    }
  ],
  "contentTemplate": "Một đoạn polyethylene có {{a}} mắt xích C2H4. Với C = 12, H = 1, khối lượng phân tử đoạn này là bao nhiêu?",
  "answerFormula": "a*28",
  "numericTolerance": 0.01,
  "explanationText": "Mỗi mắt xích C2H4 có khối lượng 28; nhân với số mắt xích.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_bio10",
  "subjectId": "bio10",
  "grade": 10,
  "chapterNumber": 1,
  "topicName": "Chu kỳ tế bào",
  "questionType": "SHORT_ANSWER",
  "difficultyTier": 2,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": true,
  "numericRules": [
    {
      "varName": "a",
      "min": 2,
      "max": 12,
      "mustBeInteger": true
    },
    {
      "varName": "b",
      "min": 2,
      "max": 5,
      "mustBeInteger": true
    }
  ],
  "contentTemplate": "Một tế bào nguyên phân liên tiếp {{b}} lần. Không có tế bào chết. Có bao nhiêu tế bào con?",
  "answerFormula": "2^b",
  "numericTolerance": 0.01,
  "explanationText": "Sau mỗi lần nguyên phân, số tế bào tăng gấp đôi.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_bio11",
  "subjectId": "bio11",
  "grade": 11,
  "chapterNumber": 1,
  "topicName": "Trao đổi khí ở thực vật",
  "questionType": "SHORT_ANSWER",
  "difficultyTier": 2,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": true,
  "numericRules": [
    {
      "varName": "a",
      "min": 2,
      "max": 12,
      "mustBeInteger": true
    },
    {
      "varName": "b",
      "min": 2,
      "max": 5,
      "mustBeInteger": true
    }
  ],
  "contentTemplate": "Một cây hấp thụ {{a}} micromol CO2 mỗi phút trong {{b}} phút. Tổng lượng CO2 hấp thụ là bao nhiêu micromol?",
  "answerFormula": "a*b",
  "numericTolerance": 0.01,
  "explanationText": "Khi tốc độ hấp thụ không đổi, tổng lượng bằng tốc độ nhân thời gian.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_bio12",
  "subjectId": "bio12",
  "grade": 12,
  "chapterNumber": 1,
  "topicName": "Di truyền quần thể",
  "questionType": "SHORT_ANSWER",
  "difficultyTier": 2,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": true,
  "numericRules": [
    {
      "varName": "a",
      "min": 2,
      "max": 12,
      "mustBeInteger": true
    },
    {
      "varName": "b",
      "min": 2,
      "max": 5,
      "mustBeInteger": true
    }
  ],
  "contentTemplate": "Quần thể có {{a}} cá thể AA và {{a}} cá thể Aa, không có aa. Có bao nhiêu allele A?",
  "answerFormula": "3*a",
  "numericTolerance": 0.01,
  "explanationText": "Mỗi AA đóng góp 2 allele A; mỗi Aa đóng góp 1 allele A.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_cs10",
  "subjectId": "cs10",
  "grade": 10,
  "chapterNumber": 1,
  "topicName": "Dữ liệu số",
  "questionType": "SHORT_ANSWER",
  "difficultyTier": 2,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": true,
  "numericRules": [
    {
      "varName": "a",
      "min": 2,
      "max": 12,
      "mustBeInteger": true
    },
    {
      "varName": "b",
      "min": 2,
      "max": 5,
      "mustBeInteger": true
    }
  ],
  "contentTemplate": "Một ảnh có {{a}} hàng và {{b}} cột pixel. Tổng số pixel là bao nhiêu?",
  "answerFormula": "a*b",
  "numericTolerance": 0.01,
  "explanationText": "Số pixel bằng số hàng nhân số cột.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_cs11",
  "subjectId": "cs11",
  "grade": 11,
  "chapterNumber": 1,
  "topicName": "Mảng hai chiều",
  "questionType": "SHORT_ANSWER",
  "difficultyTier": 2,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": true,
  "numericRules": [
    {
      "varName": "a",
      "min": 2,
      "max": 12,
      "mustBeInteger": true
    },
    {
      "varName": "b",
      "min": 2,
      "max": 5,
      "mustBeInteger": true
    }
  ],
  "contentTemplate": "Ma trận có {{a}} hàng, {{b}} cột. Duyệt mỗi phần tử đúng một lần cần bao nhiêu lượt?",
  "answerFormula": "a*b",
  "numericTolerance": 0.01,
  "explanationText": "Hai vòng lặp lồng nhau duyệt a × b phần tử.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_cs12",
  "subjectId": "cs12",
  "grade": 12,
  "chapterNumber": 1,
  "topicName": "Cơ sở dữ liệu",
  "questionType": "SHORT_ANSWER",
  "difficultyTier": 2,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": true,
  "numericRules": [
    {
      "varName": "a",
      "min": 2,
      "max": 12,
      "mustBeInteger": true
    },
    {
      "varName": "b",
      "min": 2,
      "max": 5,
      "mustBeInteger": true
    }
  ],
  "contentTemplate": "Bảng có {{a}} bản ghi, mỗi bản ghi có {{b}} trường. Tổng số ô dữ liệu là bao nhiêu?",
  "answerFormula": "a*b",
  "numericTolerance": 0.01,
  "explanationText": "Mỗi bản ghi có b trường; a bản ghi có a × b ô.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_lit10",
  "subjectId": "lit10",
  "grade": 10,
  "chapterNumber": 1,
  "topicName": "Kỹ năng nền tảng",
  "questionType": "MULTIPLE_CHOICE",
  "difficultyTier": 1,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Chi tiết nào là bằng chứng trực tiếp khi phân tích một nhân vật?",
  "staticOptions": [
    {
      "id": "a",
      "text": "Lời nói, hành động của nhân vật được trích từ văn bản.",
      "isCorrect": true
    },
    {
      "id": "b",
      "text": "Một ý kiến không dẫn chứng.",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "Một dự đoán tùy ý.",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "Không cần kiểm tra thông tin.",
      "isCorrect": false
    }
  ],
  "explanationText": "Cần dựa vào bằng chứng trong văn bản để lập luận, tránh suy diễn thiếu căn cứ.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_lit11",
  "subjectId": "lit11",
  "grade": 11,
  "chapterNumber": 1,
  "topicName": "Kỹ năng nền tảng",
  "questionType": "MULTIPLE_CHOICE",
  "difficultyTier": 1,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Chi tiết nào là bằng chứng trực tiếp khi phân tích một nhân vật?",
  "staticOptions": [
    {
      "id": "a",
      "text": "Lời nói, hành động của nhân vật được trích từ văn bản.",
      "isCorrect": true
    },
    {
      "id": "b",
      "text": "Một ý kiến không dẫn chứng.",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "Một dự đoán tùy ý.",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "Không cần kiểm tra thông tin.",
      "isCorrect": false
    }
  ],
  "explanationText": "Cần dựa vào bằng chứng trong văn bản để lập luận, tránh suy diễn thiếu căn cứ.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_lit12",
  "subjectId": "lit12",
  "grade": 12,
  "chapterNumber": 1,
  "topicName": "Kỹ năng nền tảng",
  "questionType": "MULTIPLE_CHOICE",
  "difficultyTier": 1,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Chi tiết nào là bằng chứng trực tiếp khi phân tích một nhân vật?",
  "staticOptions": [
    {
      "id": "a",
      "text": "Lời nói, hành động của nhân vật được trích từ văn bản.",
      "isCorrect": true
    },
    {
      "id": "b",
      "text": "Một ý kiến không dẫn chứng.",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "Một dự đoán tùy ý.",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "Không cần kiểm tra thông tin.",
      "isCorrect": false
    }
  ],
  "explanationText": "Cần dựa vào bằng chứng trong văn bản để lập luận, tránh suy diễn thiếu căn cứ.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_eng10",
  "subjectId": "eng10",
  "grade": 10,
  "chapterNumber": 1,
  "topicName": "Kỹ năng nền tảng",
  "questionType": "MULTIPLE_CHOICE",
  "difficultyTier": 1,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Choose the correct sentence expressing a second conditional.",
  "staticOptions": [
    {
      "id": "a",
      "text": "If I had more time, I would read more books.",
      "isCorrect": true
    },
    {
      "id": "b",
      "text": "Một ý kiến không dẫn chứng.",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "Một dự đoán tùy ý.",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "Không cần kiểm tra thông tin.",
      "isCorrect": false
    }
  ],
  "explanationText": "Second conditional: If + past simple, would + base verb; diễn tả giả định ở hiện tại.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_eng11",
  "subjectId": "eng11",
  "grade": 11,
  "chapterNumber": 1,
  "topicName": "Kỹ năng nền tảng",
  "questionType": "MULTIPLE_CHOICE",
  "difficultyTier": 1,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Choose the correct sentence expressing a second conditional.",
  "staticOptions": [
    {
      "id": "a",
      "text": "If I had more time, I would read more books.",
      "isCorrect": true
    },
    {
      "id": "b",
      "text": "Một ý kiến không dẫn chứng.",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "Một dự đoán tùy ý.",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "Không cần kiểm tra thông tin.",
      "isCorrect": false
    }
  ],
  "explanationText": "Second conditional: If + past simple, would + base verb; diễn tả giả định ở hiện tại.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_eng12",
  "subjectId": "eng12",
  "grade": 12,
  "chapterNumber": 1,
  "topicName": "Kỹ năng nền tảng",
  "questionType": "MULTIPLE_CHOICE",
  "difficultyTier": 1,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Choose the correct sentence expressing a second conditional.",
  "staticOptions": [
    {
      "id": "a",
      "text": "If I had more time, I would read more books.",
      "isCorrect": true
    },
    {
      "id": "b",
      "text": "Một ý kiến không dẫn chứng.",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "Một dự đoán tùy ý.",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "Không cần kiểm tra thông tin.",
      "isCorrect": false
    }
  ],
  "explanationText": "Second conditional: If + past simple, would + base verb; diễn tả giả định ở hiện tại.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_hist10",
  "subjectId": "hist10",
  "grade": 10,
  "chapterNumber": 1,
  "topicName": "Kỹ năng nền tảng",
  "questionType": "MULTIPLE_CHOICE",
  "difficultyTier": 1,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Đâu là nguồn sử liệu gốc phục vụ tìm hiểu một sự kiện?",
  "staticOptions": [
    {
      "id": "a",
      "text": "Nhật ký được người chứng kiến viết vào thời điểm sự kiện diễn ra.",
      "isCorrect": true
    },
    {
      "id": "b",
      "text": "Một ý kiến không dẫn chứng.",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "Một dự đoán tùy ý.",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "Không cần kiểm tra thông tin.",
      "isCorrect": false
    }
  ],
  "explanationText": "Sử liệu gốc được tạo ra trong thời kỳ xảy ra sự kiện; vẫn cần kiểm tra tác giả, bối cảnh và đối chiếu nguồn.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_hist11",
  "subjectId": "hist11",
  "grade": 11,
  "chapterNumber": 1,
  "topicName": "Kỹ năng nền tảng",
  "questionType": "MULTIPLE_CHOICE",
  "difficultyTier": 1,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Đâu là nguồn sử liệu gốc phục vụ tìm hiểu một sự kiện?",
  "staticOptions": [
    {
      "id": "a",
      "text": "Nhật ký được người chứng kiến viết vào thời điểm sự kiện diễn ra.",
      "isCorrect": true
    },
    {
      "id": "b",
      "text": "Một ý kiến không dẫn chứng.",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "Một dự đoán tùy ý.",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "Không cần kiểm tra thông tin.",
      "isCorrect": false
    }
  ],
  "explanationText": "Sử liệu gốc được tạo ra trong thời kỳ xảy ra sự kiện; vẫn cần kiểm tra tác giả, bối cảnh và đối chiếu nguồn.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_hist12",
  "subjectId": "hist12",
  "grade": 12,
  "chapterNumber": 1,
  "topicName": "Kỹ năng nền tảng",
  "questionType": "MULTIPLE_CHOICE",
  "difficultyTier": 1,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Đâu là nguồn sử liệu gốc phục vụ tìm hiểu một sự kiện?",
  "staticOptions": [
    {
      "id": "a",
      "text": "Nhật ký được người chứng kiến viết vào thời điểm sự kiện diễn ra.",
      "isCorrect": true
    },
    {
      "id": "b",
      "text": "Một ý kiến không dẫn chứng.",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "Một dự đoán tùy ý.",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "Không cần kiểm tra thông tin.",
      "isCorrect": false
    }
  ],
  "explanationText": "Sử liệu gốc được tạo ra trong thời kỳ xảy ra sự kiện; vẫn cần kiểm tra tác giả, bối cảnh và đối chiếu nguồn.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "python_lab_10",
  "subjectId": "cs10",
  "grade": 10,
  "chapterNumber": 1,
  "topicName": "Lập trình Python",
  "questionType": "PYTHON_CODING",
  "difficultyTier": 2,
  "estimatedSeconds": 180,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Viết hàm solve(a, b) trả về tổng hai số.",
  "functionName": "solve",
  "starterCode": "def solve(a, b):\n    pass",
  "testCases": [
    {
      "id": "tc0",
      "input": "2, 3",
      "expectedOutput": "5",
      "description": "Trường hợp 1",
      "isHidden": false
    },
    {
      "id": "tc1",
      "input": "-4, 4",
      "expectedOutput": "0",
      "description": "Trường hợp 2",
      "isHidden": true
    },
    {
      "id": "tc2",
      "input": "0, 0",
      "expectedOutput": "0",
      "description": "Trường hợp 3",
      "isHidden": true
    }
  ],
  "explanationText": "Dùng return a + b.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "python_lab_11",
  "subjectId": "cs11",
  "grade": 11,
  "chapterNumber": 1,
  "topicName": "Lập trình Python",
  "questionType": "PYTHON_CODING",
  "difficultyTier": 2,
  "estimatedSeconds": 180,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Viết hàm solve(n) trả về tổng từ 1 đến n, với n nguyên không âm.",
  "functionName": "solve",
  "starterCode": "def solve(n):\n    pass",
  "testCases": [
    {
      "id": "tc0",
      "input": "5",
      "expectedOutput": "15",
      "description": "Trường hợp 1",
      "isHidden": false
    },
    {
      "id": "tc1",
      "input": "0",
      "expectedOutput": "0",
      "description": "Trường hợp 2",
      "isHidden": true
    },
    {
      "id": "tc2",
      "input": "100",
      "expectedOutput": "5050",
      "description": "Trường hợp 3",
      "isHidden": true
    }
  ],
  "explanationText": "Khởi tạo total = 0, duyệt i từ 1 đến n với range(1, n + 1), cộng i vào total rồi trả về total.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "python_lab_12",
  "subjectId": "cs12",
  "grade": 12,
  "chapterNumber": 1,
  "topicName": "Lập trình Python",
  "questionType": "PYTHON_CODING",
  "difficultyTier": 2,
  "estimatedSeconds": 180,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Viết hàm solve(a, b) trả về số lớn hơn trong hai số.",
  "functionName": "solve",
  "starterCode": "def solve(a, b):\n    pass",
  "testCases": [
    {
      "id": "tc0",
      "input": "2, 9",
      "expectedOutput": "9",
      "description": "Trường hợp 1",
      "isHidden": false
    },
    {
      "id": "tc1",
      "input": "-2, -5",
      "expectedOutput": "-2",
      "description": "Trường hợp 2",
      "isHidden": true
    },
    {
      "id": "tc2",
      "input": "7, 7",
      "expectedOutput": "7",
      "description": "Trường hợp 3",
      "isHidden": true
    }
  ],
  "explanationText": "So sánh a và b; trả về a nếu a >= b, ngược lại trả về b.",
  "isVerified": true
});

// A parameterized math anchor keeps the landing demo's two independent variants honest.
MULTI_SUBJECT_QUESTIONS.push({
  id: 'sample_math10_dynamic', subjectId: 'math10', grade: 10, chapterNumber: 1,
  topicName: 'Hàm số bậc hai', questionType: 'MULTIPLE_CHOICE', difficultyTier: 1,
  estimatedSeconds: 45, textbookSet: 'ALL', isParameterized: true,
  numericRules: [{ varName: 'a', min: 2, max: 12, mustBeInteger: true }],
  contentTemplate: 'Tìm hoành độ đỉnh của parabol $y = x^2 - 2 \\cdot {{a}}x + 1$.',
  answerFormula: 'a', explanationText: 'Với hệ số b = -2 × {{a}}, ta có x_I = -b/(2a_hệ_số) = {{a}}.',
  isVerified: true,
});
