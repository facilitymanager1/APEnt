import { v4 as uuidv4 } from 'uuid';
import fs from 'fs-extra';
import path from 'path';
import archiver from 'archiver';
import { logger } from '@apent/common';
import { 
  ReportExecution, 
  ReportArchive, 
  ReportResult 
} from '../types';
import { ReportArchiveRepository } from '../repositories/ReportArchiveRepository';

export class ArchiveService {
  private archiveRepository: ReportArchiveRepository;
  private archiveDir: string;

  constructor() {
    this.archiveRepository = new ReportArchiveRepository();
    this.archiveDir = path.join(process.cwd(), 'archives');
    this.initializeArchiveDirectory();
  }

  async archiveExecution(
    execution: ReportExecution, 
    retentionPeriod: number
  ): Promise<ReportArchive> {
    logger.info(`Archiving execution: ${execution.id}`, { 
      executionId: execution.id,
      retentionPeriod 
    });

    try {
      // Create archive directory for this execution
      const archiveName = `execution_${execution.id}_${Date.now()}.zip`;
      const archivePath = path.join(this.archiveDir, archiveName);
      
      // Create ZIP archive
      await this.createZipArchive(execution, archivePath);
      
      // Calculate delete date
      const deleteAt = new Date();
      deleteAt.setDate(deleteAt.getDate() + retentionPeriod);
      
      // Create archive record
      const archive: ReportArchive = {
        id: uuidv4(),
        templateId: execution.templateId,
        executionId: execution.id,
        originalPath: execution.results[0]?.filePath || '',
        archivePath: archivePath,
        archivedAt: new Date(),
        retentionPeriod,
        deleteAt,
        metadata: {
          executionStatus: execution.status,
          outputFormats: execution.outputFormats,
          resultCount: execution.results.length,
          executionTime: execution.endTime ? 
            execution.endTime.getTime() - execution.startTime.getTime() : null
        }
      };
      
      // Save archive record
      const savedArchive = await this.archiveRepository.create(archive);
      
      // Mark results as archived
      for (const result of execution.results) {
        result.isArchived = true;
        result.archiveDate = new Date();
      }
      
      logger.info(`Execution archived successfully: ${archive.id}`, { 
        archiveId: archive.id,
        executionId: execution.id,
        archivePath
      });
      
      return savedArchive;
      
    } catch (error) {
      logger.error(`Failed to archive execution: ${error.message}`, { 
        executionId: execution.id,
        error: error.message 
      });
      throw error;
    }
  }

  async getArchive(archiveId: string): Promise<ReportArchive | null> {
    return await this.archiveRepository.findById(archiveId);
  }

  async getArchives(
    templateId?: string,
    executionId?: string,
    page: number = 1,
    pageSize: number = 20
  ): Promise<{ archives: ReportArchive[]; total: number }> {
    const filters: any = {};
    
    if (templateId) {
      filters.templateId = templateId;
    }
    
    if (executionId) {
      filters.executionId = executionId;
    }
    
    return await this.archiveRepository.findMany(filters, page, pageSize);
  }

  async restoreArchive(archiveId: string, restorePath?: string): Promise<string> {
    logger.info(`Restoring archive: ${archiveId}`, { archiveId });
    
    const archive = await this.archiveRepository.findById(archiveId);
    if (!archive) {
      throw new Error('Archive not found');
    }
    
    if (!await fs.pathExists(archive.archivePath)) {
      throw new Error('Archive file not found on disk');
    }
    
    // Determine restore path
    const targetPath = restorePath || path.join(process.cwd(), 'restored', archive.id);
    await fs.ensureDir(targetPath);
    
    // Extract archive
    await this.extractArchive(archive.archivePath, targetPath);
    
    logger.info(`Archive restored successfully: ${archiveId}`, { 
      archiveId,
      restorePath: targetPath
    });
    
    return targetPath;
  }

  async deleteArchive(archiveId: string): Promise<void> {
    logger.info(`Deleting archive: ${archiveId}`, { archiveId });
    
    const archive = await this.archiveRepository.findById(archiveId);
    if (!archive) {
      throw new Error('Archive not found');
    }
    
    // Delete archive file from disk
    if (await fs.pathExists(archive.archivePath)) {
      await fs.remove(archive.archivePath);
    }
    
    // Delete archive record
    await this.archiveRepository.delete(archiveId);
    
    logger.info(`Archive deleted successfully: ${archiveId}`, { archiveId });
  }

  async cleanupExpiredArchives(): Promise<number> {
    logger.info('Cleaning up expired archives');
    
    try {
      const expiredArchives = await this.archiveRepository.findExpired();
      let cleanedCount = 0;
      
      for (const archive of expiredArchives) {
        try {
          await this.deleteArchive(archive.id);
          cleanedCount++;
        } catch (error) {
          logger.error(`Failed to delete expired archive: ${archive.id}`, { 
            archiveId: archive.id,
            error: error.message 
          });
        }
      }
      
      logger.info(`Expired archives cleanup completed: ${cleanedCount} deleted`, { 
        cleanedCount,
        totalExpired: expiredArchives.length
      });
      
      return cleanedCount;
      
    } catch (error) {
      logger.error(`Failed to cleanup expired archives: ${error.message}`, { 
        error: error.message 
      });
      throw error;
    }
  }

  async getStorageUsage(): Promise<{
    totalArchives: number;
    totalSize: number;
    oldestArchive?: Date;
    newestArchive?: Date;
  }> {
    const { archives } = await this.archiveRepository.findMany({}, 1, 1000);
    
    let totalSize = 0;
    let oldestDate: Date | undefined;
    let newestDate: Date | undefined;
    
    for (const archive of archives) {
      try {
        if (await fs.pathExists(archive.archivePath)) {
          const stats = await fs.stat(archive.archivePath);
          totalSize += stats.size;
        }
        
        if (!oldestDate || archive.archivedAt < oldestDate) {
          oldestDate = archive.archivedAt;
        }
        
        if (!newestDate || archive.archivedAt > newestDate) {
          newestDate = archive.archivedAt;
        }
      } catch (error) {
        logger.warn(`Failed to get stats for archive: ${archive.id}`, { 
          archiveId: archive.id,
          error: error.message 
        });
      }
    }
    
    return {
      totalArchives: archives.length,
      totalSize,
      oldestArchive: oldestDate,
      newestArchive: newestDate
    };
  }

  private async createZipArchive(execution: ReportExecution, archivePath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const output = fs.createWriteStream(archivePath);
      const archive = archiver('zip', { zlib: { level: 9 } });
      
      output.on('close', () => {
        logger.info(`Archive created: ${archive.pointer()} total bytes`, { 
          archivePath,
          size: archive.pointer()
        });
        resolve();
      });
      
      archive.on('error', (err) => {
        reject(err);
      });
      
      archive.pipe(output);
      
      // Add execution metadata
      archive.append(JSON.stringify(execution, null, 2), { 
        name: 'execution.json' 
      });
      
      // Add result files
      for (let i = 0; i < execution.results.length; i++) {
        const result = execution.results[i];
        if (await fs.pathExists(result.filePath)) {
          archive.file(result.filePath, { 
            name: `results/${result.fileName}` 
          });
        }
      }
      
      archive.finalize();
    });
  }

  private async extractArchive(archivePath: string, targetPath: string): Promise<void> {
    // This would use a library like 'yauzl' for ZIP extraction
    // For now, this is a placeholder implementation
    logger.info(`Extracting archive: ${archivePath} to ${targetPath}`);
    
    // Create target directory
    await fs.ensureDir(targetPath);
    
    // In a real implementation, extract the ZIP file here
    // For now, we'll just copy the archive file
    const targetFile = path.join(targetPath, path.basename(archivePath));
    await fs.copy(archivePath, targetFile);
  }

  private initializeArchiveDirectory(): void {
    fs.ensureDirSync(this.archiveDir);
    logger.info(`Archive directory initialized: ${this.archiveDir}`);
  }

  // Public method to set custom archive repository (for testing)
  public setArchiveRepository(repository: ReportArchiveRepository): void {
    this.archiveRepository = repository;
  }
}
