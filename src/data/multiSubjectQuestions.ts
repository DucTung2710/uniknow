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
  "topicName": "Vật lí nhiệt",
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
  "contentTemplate": "Đun nóng {{a}} kg nước (nhiệt dung riêng 4200 J/(kg·K)) tăng thêm {{b}} °C. Nhiệt lượng cần cung cấp (kJ) là bao nhiêu?",
  "answerFormula": "a*b*4.2",
  "numericTolerance": 0.01,
  "explanationText": "Nhiệt lượng Q = m × c × ΔT = {{a}} × 4200 × {{b}} J = {{a}} × 4.2 × {{b}} kJ.",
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
  "chapterNumber": 4,
  "topicName": "Thiết kế trang web HTML/CSS",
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
  "contentTemplate": "Một bảng HTML (<table>) gồm {{a}} thẻ hàng <tr>, mỗi hàng chứa {{b}} ô dữ liệu <td>. Tổng số thẻ <td> trong bảng là bao nhiêu?",
  "answerFormula": "a*b",
  "numericTolerance": 0.01,
  "explanationText": "Mỗi thẻ <tr> chứa b thẻ <td>, nên a hàng có tổng cộng a × b thẻ <td>.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_lit10",
  "subjectId": "lit10",
  "grade": 10,
  "chapterNumber": 1,
  "topicName": "Thần thoại và Sử thi",
  "questionType": "MULTIPLE_CHOICE",
  "difficultyTier": 1,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Đặc điểm nổi bật của không gian và thời gian trong sử thi dân gian là gì?",
  "staticOptions": [
    {
      "id": "a",
      "text": "Không gian rộng lớn, kỳ vĩ; thời gian quá khứ thiêng liêng gắn với lịch sử cộng đồng.",
      "isCorrect": true
    },
    {
      "id": "b",
      "text": "Không gian sinh hoạt đời thường chật hẹp trong gia đình hiện đại.",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "Thời gian tuyến tính chính xác từng giờ theo nhật kí cá nhân.",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "Chỉ xoay quanh xung đột tâm lí thầm kín của nhân vật cá thể.",
      "isCorrect": false
    }
  ],
  "explanationText": "Sử thi phản ánh những sự kiện trọng đại của cộng đồng trong không gian sử thi kì vĩ và thời gian quá khứ thiêng liêng.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_lit11",
  "subjectId": "lit11",
  "grade": 11,
  "chapterNumber": 1,
  "topicName": "Truyện ngắn và Điểm nhìn trần thuật",
  "questionType": "MULTIPLE_CHOICE",
  "difficultyTier": 1,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Việc dịch chuyển điểm nhìn trần thuật trong truyện ngắn hiện đại thường nhằm mục đích nào?",
  "staticOptions": [
    {
      "id": "a",
      "text": "Mở rộng góc quan sát, soi chiếu tâm lí nhân vật và tạo tính đa thanh cho câu chuyện.",
      "isCorrect": true
    },
    {
      "id": "b",
      "text": "Liệt kê niên biểu các sự kiện lịch sử theo trình tự hành chính.",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "Loại bỏ hoàn toàn giọng điệu và cảm xúc của người kể chuyện.",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "Thay thế toàn bộ cốt truyện bằng các số liệu thống kê khoa học.",
      "isCorrect": false
    }
  ],
  "explanationText": "Trong truyện ngắn hiện đại (Ngữ văn 11 GDPT 2018), sự dịch chuyển điểm nhìn giúp thể hiện chiều sâu nội tâm và cái nhìn đa chiều.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_lit12",
  "subjectId": "lit12",
  "grade": 12,
  "chapterNumber": 1,
  "topicName": "Tiểu thuyết và Thơ hiện đại",
  "questionType": "MULTIPLE_CHOICE",
  "difficultyTier": 1,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Trong bài văn nghị luận về một vấn đề xã hội (Ngữ văn 12), yếu tố nào quyết định sức thuyết phục của lập luận?",
  "staticOptions": [
    {
      "id": "a",
      "text": "Hệ thống luận điểm rõ ràng, lí lẽ sắc bén kết hợp bằng chứng xác thực từ đời sống.",
      "isCorrect": true
    },
    {
      "id": "b",
      "text": "Dùng nhiều từ ngữ cảm thán chủ quan mà không cần bằng chứng.",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "Chép lại nguyên văn các đoạn miêu tả thiên nhiên từ văn bản đọc hiểu.",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "Tránh né việc đối thoại với các quan điểm trái chiều.",
      "isCorrect": false
    }
  ],
  "explanationText": "Nghị luận xã hội chuẩn GDPT 2018 đòi hỏi luận điểm mạch lạc, lí lẽ chặt chẽ và bằng chứng thực tế xác đáng.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_eng10",
  "subjectId": "eng10",
  "grade": 10,
  "chapterNumber": 1,
  "topicName": "Family Life & Conditionals",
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
      "text": "If I have more time, I would read more books.",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "If I had more time, I will read more books.",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "If I would have more time, I read more books.",
      "isCorrect": false
    }
  ],
  "explanationText": "Second conditional: If + past simple, would + base verb; diễn tả giả định không có thật ở hiện tại.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_eng11",
  "subjectId": "eng11",
  "grade": 11,
  "chapterNumber": 1,
  "topicName": "A Long and Healthy Life",
  "questionType": "MULTIPLE_CHOICE",
  "difficultyTier": 1,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Choose the best option: She ______ regular yoga since she moved to this city three years ago.",
  "staticOptions": [
    {
      "id": "a",
      "text": "has practiced",
      "isCorrect": true
    },
    {
      "id": "b",
      "text": "practiced",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "practices",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "will practice",
      "isCorrect": false
    }
  ],
  "explanationText": "Dấu hiệu 'since + mệnh đề quá khứ đơn' dùng thì hiện tại hoàn thành (has/have + V3/ed).",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_eng12",
  "subjectId": "eng12",
  "grade": 12,
  "chapterNumber": 1,
  "topicName": "Green Living & Relative Clauses",
  "questionType": "MULTIPLE_CHOICE",
  "difficultyTier": 1,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Choose the best option: Many students now sort plastic waste at school, ______ helps reduce landfill pollution.",
  "staticOptions": [
    {
      "id": "a",
      "text": "which",
      "isCorrect": true
    },
    {
      "id": "b",
      "text": "that",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "what",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "who",
      "isCorrect": false
    }
  ],
  "explanationText": "Mệnh đề quan hệ không xác định bổ nghĩa cho cả mệnh đề đứng trước luôn dùng 'which' sau dấu phẩy, không dùng 'that'.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_hist10",
  "subjectId": "hist10",
  "grade": 10,
  "chapterNumber": 1,
  "topicName": "Lịch sử và Sử học",
  "questionType": "MULTIPLE_CHOICE",
  "difficultyTier": 1,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Đâu là nguồn sử liệu gốc phục vụ tìm hiểu một sự kiện lịch sử?",
  "staticOptions": [
    {
      "id": "a",
      "text": "Nhật ký hoặc văn bản hành chính được tạo ra vào thời điểm sự kiện diễn ra.",
      "isCorrect": true
    },
    {
      "id": "b",
      "text": "Một bài bình luận trên mạng xã hội không có nguồn dẫn.",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "Một tác phẩm tiểu thuyết hư cấu viết sau sự kiện hàng trăm năm.",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "Lời đồn truyền miệng chưa được kiểm chứng niên đại.",
      "isCorrect": false
    }
  ],
  "explanationText": "Sử liệu gốc được tạo ra trực tiếp trong thời kỳ xảy ra sự kiện và cần được đối chiếu, giám định nguồn.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_hist11",
  "subjectId": "hist11",
  "grade": 11,
  "chapterNumber": 1,
  "topicName": "Cách mạng tư sản thời cận đại",
  "questionType": "MULTIPLE_CHOICE",
  "difficultyTier": 1,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Mục tiêu chung cốt lõi của các cuộc cách mạng tư sản tiêu biểu (Anh, Mỹ, Pháp) là gì?",
  "staticOptions": [
    {
      "id": "a",
      "text": "Xóa bỏ rào cản phong kiến/thực dân, mở đường cho kinh tế tư bản chủ nghĩa phát triển.",
      "isCorrect": true
    },
    {
      "id": "b",
      "text": "Khôi phục chế độ quân chủ chuyên chế tuyệt đối.",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "Xóa bỏ hoàn toàn quyền sở hữu tư nhân về tư liệu sản xuất.",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "Duy trì chế độ đẳng cấp phong kiến truyền thống.",
      "isCorrect": false
    }
  ],
  "explanationText": "Cách mạng tư sản nhằm lật đổ ách thống trị phong kiến hoặc thực dân, xác lập quyền tự do tư sản và thúc đẩy kinh tế TBCN.",
  "isVerified": true
});
MULTI_SUBJECT_QUESTIONS.push({
  "id": "sample_hist12",
  "subjectId": "hist12",
  "grade": 12,
  "chapterNumber": 1,
  "topicName": "Trật tự thế giới sau Chiến tranh thế giới thứ hai",
  "questionType": "MULTIPLE_CHOICE",
  "difficultyTier": 1,
  "estimatedSeconds": 60,
  "textbookSet": "ALL",
  "isParameterized": false,
  "contentTemplate": "Tổ chức quốc tế nào được thành lập năm 1945 với mục tiêu hàng đầu là duy trì hòa bình và an ninh thế giới?",
  "staticOptions": [
    {
      "id": "a",
      "text": "Liên hợp quốc (United Nations).",
      "isCorrect": true
    },
    {
      "id": "b",
      "text": "Hiệp hội các quốc gia Đông Nam Á (ASEAN).",
      "isCorrect": false
    },
    {
      "id": "c",
      "text": "Liên minh châu Âu (EU).",
      "isCorrect": false
    },
    {
      "id": "d",
      "text": "Tổ chức Thương mại Thế giới (WTO).",
      "isCorrect": false
    }
  ],
  "explanationText": "Liên hợp quốc chính thức thành lập năm 1945 (Hiến chương San Francisco) nhằm duy trì hòa bình, an ninh quốc tế và thúc đẩy hợp tác.",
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
  id: 'sample_math10_dynamic', subjectId: 'math10', grade: 10, chapterNumber: 6,
  topicName: 'Hàm số bậc hai', questionType: 'MULTIPLE_CHOICE', difficultyTier: 1,
  estimatedSeconds: 45, textbookSet: 'ALL', isParameterized: true,
  numericRules: [{ varName: 'a', min: 2, max: 12, mustBeInteger: true }],
  contentTemplate: 'Tìm hoành độ đỉnh của parabol $y = x^2 - 2 \\cdot {{a}}x + 1$.',
  answerFormula: 'a', explanationText: 'Với hệ số b = -2 × {{a}}, ta có x_I = -b/(2a_hệ_số) = {{a}}.',
  isVerified: true,
});
