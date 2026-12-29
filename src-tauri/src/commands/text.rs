use crate::error::{AppError, AppResult};
use encoding_rs::{GBK, UTF_16BE, UTF_16LE, UTF_8};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub enum Encoding {
    #[serde(rename = "UTF-8")]
    Utf8,
    #[serde(rename = "UTF-8 BOM")]
    Utf8Bom,
    #[serde(rename = "UTF-16LE")]
    Utf16Le,
    #[serde(rename = "UTF-16BE")]
    Utf16Be,
    #[serde(rename = "GBK")]
    Gbk,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct TextFormat {
    encoding: Encoding,
    crlf: bool,
}

fn invalid_encoding() -> AppError {
    AppError::new("invalid_encoding", "无法识别文本编码。请使用 UTF-8、带 BOM 的 UTF-16 或 GBK 文件。")
}

pub fn decode(bytes: &[u8]) -> AppResult<(String, TextFormat)> {
    let (codec, encoding, data) = if let Some(data) = bytes.strip_prefix(&[0xef, 0xbb, 0xbf]) {
        (UTF_8, Encoding::Utf8Bom, data)
    } else if let Some(data) = bytes.strip_prefix(&[0xff, 0xfe]) {
        (UTF_16LE, Encoding::Utf16Le, data)
    } else if let Some(data) = bytes.strip_prefix(&[0xfe, 0xff]) {
        (UTF_16BE, Encoding::Utf16Be, data)
    } else if std::str::from_utf8(bytes).is_ok() {
        (UTF_8, Encoding::Utf8, bytes)
    } else {
        (GBK, Encoding::Gbk, bytes)
    };
    let text = codec.decode_without_bom_handling_and_without_replacement(data)
        .ok_or_else(invalid_encoding)?;
    // 旧编码必须能无损地来回转换，避免误把二进制或损坏的文件当作 Markdown 保存。
    if text.contains('\0') || (codec == GBK && GBK.encode(&text).0.as_ref() != data) {
        return Err(invalid_encoding());
    }
    let crlf = text.contains("\r\n");
    Ok((text.into_owned(), TextFormat { encoding, crlf }))
}

pub fn encode(content: String, format: TextFormat) -> AppResult<Vec<u8>> {
    let text = if format.crlf { content.replace("\r\n", "\n").replace('\n', "\r\n") } else { content };
    match format.encoding {
        Encoding::Utf8 => Ok(text.into_bytes()),
        Encoding::Utf8Bom => Ok([b"\xef\xbb\xbf".as_slice(), text.as_bytes()].concat()),
        Encoding::Utf16Le | Encoding::Utf16Be => {
            let mut bytes = Vec::with_capacity(text.len() * 2 + 2);
            for word in std::iter::once(0xfeff).chain(text.encode_utf16()) {
                bytes.extend(match format.encoding {
                    Encoding::Utf16Le => word.to_le_bytes(),
                    _ => word.to_be_bytes(),
                });
            }
            Ok(bytes)
        }
        Encoding::Gbk => {
            let (bytes, _, failed) = GBK.encode(&text);
            if failed {
                return Err(AppError::new("unrepresentable", "文档含 GBK 无法表示的字符，原文件已保留。请先将文件转换为 UTF-8。"));
            }
            Ok(bytes.into_owned())
        }
    }
}
