using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using Volo.Abp.Domain.Entities.Auditing;

namespace MediFlow.Inventories;

public class StockBatch : FullAuditedAggregateRoot<Guid>
{
    public Guid DrugId { get; set; } // Hangi İlaç? (ID ile referans)
    public Guid WarehouseId { get; set; } // Hangi Depoda? (ID ile referans)
    public Guid SupplierId { get; set; } // Artık null olamaz, zorunlu alan!

    public required string LotNumber { get; set; } // Üretim Parti Numarası (Örn: "LOT-2026-A45")
    public DateTime ExpirationDate { get; set; } // Son Kullanma Tarihi (SKT)

    public int Quantity { get; set; } // Bu partiden/lottan depoda kaç kutu kaldı?
    public int ReservedQuantity { get; set; } // Bu partiden/lottan kaç kutu siparişlerde rezerve edildi? (Örn: 10 kutu siparişlerde bekliyor, 40 kutu depoda mevcut, toplam 50 kutu)

    public  required string ShelfLocation { get; set; } // Örn: "Koridor-A / Raf-3 / Kutu-12" 5")
    public bool IsQuarantined { get; set; }  //Toplatma veya hasar durumunda bu parti satılamaz hale gelir.

    // [İTS DataMatrix & Parti Geri Çağırma] GS1/İTS izlenebilirlik alanları
    public string Gtin { get; set; } = string.Empty; // 14 haneli GTIN barkodu (AI 01)
    public bool IsRecalled { get; set; } // Bu parti geri çağrıldı mı? (Toplatma)
    public string RecallReason { get; set; } = string.Empty; // Geri çağırma nedeni

    public bool IsColdChain { get; set; } // Soğuk zincir ürünü mü? (2°C-8°C)

    // Minimum stok seviyesi (default: 20) - altına düştüğünde kritik stok uyarısı
    public int MinimumStockLevel { get; set; } = 20;

    // Optimistic concurrency: aynı anda iki kullanıcı stok güncellemeye çalışınca lost update önlenir
    [ConcurrencyCheck]
    [DatabaseGenerated(DatabaseGeneratedOption.Computed)]
    public byte[] RowVersion { get; set; } = Array.Empty<byte>();
}
