using System;
using System.Globalization;
using System.Text.RegularExpressions;

namespace MediFlow.Inventories;

/// <summary>
/// GS1/İTS DataMatrix formatını ayrıştırır: (01)GTIN(21)SeriNo(17)SKT(10)PartiNo
/// AI (Application Identifier) etiketlerinden alanları çıkarır.
/// Örnek: (01)01234567890128(21)1234567890(17)261231(10)LOT12345
/// </summary>
public static class GS1DataMatrixParser
{
    /// <summary>
    /// GS1 DataMatrix string'ini ayrıştırır.
    /// </summary>
    /// <param name="dataMatrix">GS1 formatlı DataMatrix string</param>
    /// <returns>GS1ParseResultDto with parsed values</returns>
    /// <exception cref="ArgumentException">Format geçersizse veya GTIN eksikse</exception>
    public static GS1ParseResultDto Parse(string dataMatrix)
    {
        if (string.IsNullOrWhiteSpace(dataMatrix))
            throw new ArgumentException("DataMatrix string boş olamaz.", nameof(dataMatrix));

        var result = new GS1ParseResultDto();

        // GS1 AI pattern: (NN)value - ai kodu 2-4 haneli, değer parantezsiz metin
        var matches = Regex.Matches(dataMatrix, @"\((\d{2,4})\)([^()]+)");

        foreach (Match match in matches)
        {
            var ai = match.Groups[1].Value;
            var value = match.Groups[2].Value.Trim();

            switch (ai)
            {
                case "01": // GTIN (14 haneli barkod)
                    result.Gtin = value;
                    break;

                case "21": // Serial Number (seri no)
                    result.SerialNumber = value;
                    break;

                case "17": // Expiration Date (YYMMDD veya YYMM formatında)
                    if (TryParseGS1Date(value, out var expDate))
                    {
                        result.ExpirationDate = expDate;
                    }
                    break;

                case "10": // Batch/Lot Number (parti no)
                    result.BatchNumber = value;
                    break;
                // Diğer AI'ler bilinçli olarak yok sayılır (genişletilebilir)
            }
        }

        if (string.IsNullOrEmpty(result.Gtin))
        {
            throw new ArgumentException("GS1 DataMatrix'de GTIN (AI 01) bulunamadı.", nameof(dataMatrix));
        }

        // GTIN 14 haneli olmalı
        if (result.Gtin.Length != 14)
        {
            throw new ArgumentException($"GTIN {result.Gtin.Length} haneli. 14 haneli GTIN bekleniyor.", nameof(dataMatrix));
        }

        return result;
    }

    /// <summary>
    /// GS1 AI-17/AI-13 tarih formatlarını ayrıştırır:
    /// - 6 hane: YYMMDD (örn: 261231 → 31 Aralık 2026)
    /// - 4 hane: YYMM  (örn: 2612 → Aralık 2026)
    /// 2. yüzyıl varsayımı: 00-49 → 2000-2049, 50-99 → 1950-1999
    /// </summary>
    private static bool TryParseGS1Date(string value, out DateTime date)
    {
        date = default;

        try
        {
            int year, month, day = 1;

            if (value.Length == 6)
            {
                year = int.Parse(value.Substring(0, 2));
                month = int.Parse(value.Substring(2, 2));
                day = int.Parse(value.Substring(4, 2));
            }
            else if (value.Length == 4)
            {
                year = int.Parse(value.Substring(0, 2));
                month = int.Parse(value.Substring(2, 2));
                // Ayın son günü varsay (en güvenli varsayım)
                day = DateTime.DaysInMonth(year >= 50 ? 1900 + year : 2000 + year, month);
            }
            else
            {
                return false;
            }

            // 2. yüzyıl varsayımı
            int fullYear = year >= 50 ? 1900 + year : 2000 + year;
            date = new DateTime(fullYear, month, day, 23, 59, 59, DateTimeKind.Utc);
            return true;
        }
        catch (Exception)
        {
            return false;
        }
    }
}