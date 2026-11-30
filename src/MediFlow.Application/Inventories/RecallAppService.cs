using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Users;
using MediFlow.EntityFrameworkCore;
using MediFlow.Inventories;

namespace MediFlow.Application.Inventories;

public class RecallAppService : ApplicationService, IRecallAppService
{
    private readonly IRepository<Recall, Guid> _recallRepository;
    private readonly ICurrentUser _currentUser;

    public RecallAppService(
        IRepository<Recall, Guid> recallRepository,
        ICurrentUser currentUser)
    {
        _recallRepository = recallRepository;
        _currentUser = currentUser;
    }

    public async Task<List<RecallDto>> GetActiveAsync()
    {
        var recalls = await _recallRepository.GetListAsync(r => r.Status == MediFlow.Inventories.RecallStatus.Active);
        return recalls.Select(r => new RecallDto
        {
            Id = r.Id,
            BatchId = r.BatchId,
            Reason = r.Reason,
            InitiatedByUserId = r.InitiatedByUserId,
            AffectedCount = r.AffectedCount,
            Status = r.Status.ToString(),
            InitiatedAt = r.InitiatedAt,
            ResolvedAt = r.ResolvedAt
        }).ToList();
    }

    public async Task<RecallDto> ResolveAsync(Guid id, string note)
    {
        var recall = await _recallRepository.GetAsync(id);
        recall.Resolve(note);
        await _recallRepository.UpdateAsync(recall);
        return new RecallDto
        {
            Id = recall.Id,
            BatchId = recall.BatchId,
            Reason = recall.Reason,
            InitiatedByUserId = recall.InitiatedByUserId,
            AffectedCount = recall.AffectedCount,
            Status = recall.Status.ToString(),
            InitiatedAt = recall.InitiatedAt,
            ResolvedAt = recall.ResolvedAt
        };
    }

    public async Task<RecallDto> CreateAsync(Guid batchId, string reason, Guid userId)
    {
        var recall = new Recall(batchId, reason, userId, 100);
        await _recallRepository.InsertAsync(recall);
        return new RecallDto
        {
            Id = recall.Id,
            BatchId = recall.BatchId,
            Reason = recall.Reason,
            InitiatedByUserId = recall.InitiatedByUserId,
            AffectedCount = recall.AffectedCount,
            Status = recall.Status.ToString(),
            InitiatedAt = recall.InitiatedAt,
            ResolvedAt = recall.ResolvedAt
        };
    }
}
