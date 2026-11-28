using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MediFlow.Migrations
{
    /// <inheritdoc />
    public partial class AddGs1AndRecallFieldsToStockBatch : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Gtin",
                table: "AppStockBatches",
                type: "character varying(14)",
                maxLength: 14,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsRecalled",
                table: "AppStockBatches",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "RecallReason",
                table: "AppStockBatches",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            // Indexes for performance
            migrationBuilder.CreateIndex(
                name: "IX_AppStockBatches_Gtin",
                table: "AppStockBatches",
                column: "Gtin");

            migrationBuilder.CreateIndex(
                name: "IX_AppStockBatches_IsRecalled",
                table: "AppStockBatches",
                column: "IsRecalled");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_AppStockBatches_Gtin",
                table: "AppStockBatches");

            migrationBuilder.DropIndex(
                name: "IX_AppStockBatches_IsRecalled",
                table: "AppStockBatches");

            migrationBuilder.DropColumn(
                name: "Gtin",
                table: "AppStockBatches");

            migrationBuilder.DropColumn(
                name: "IsRecalled",
                table: "AppStockBatches");

            migrationBuilder.DropColumn(
                name: "RecallReason",
                table: "AppStockBatches");
        }
    }
}