import * as nodemailer from 'nodemailer';
import * as fs from 'fs-extra';
import * as path from 'path';
import axios from 'axios';
import { logger } from '@apent/common';
import { 
  ReportResult, 
  DeliveryChannel, 
  DeliveryConfiguration,
  EmailConfiguration,
  FTPConfiguration,
  WebhookConfiguration,
  StorageConfiguration
} from '../types';

export class DeliveryService {
  private emailTransporter: nodemailer.Transporter | null = null;

  constructor() {
    this.initializeEmailTransporter();
  }

  async deliver(result: ReportResult, channel: DeliveryChannel): Promise<void> {
    if (!channel.isActive) {
      logger.warn(`Delivery channel is disabled: ${channel.type}`);
      return;
    }

    logger.info(`Delivering report via ${channel.type}`, {
      resultId: result.id,
      format: result.format,
      channel: channel.type
    });

    try {
      switch (channel.type) {
        case 'email':
          await this.deliverViaEmail(result, channel.configuration.email!);
          break;
        case 'ftp':
          await this.deliverViaFTP(result, channel.configuration.ftp!);
          break;
        case 'webhook':
          await this.deliverViaWebhook(result, channel.configuration.webhook!);
          break;
        case 'storage':
          await this.deliverViaStorage(result, channel.configuration.storage!);
          break;
        case 'download':
          await this.prepareForDownload(result);
          break;
        default:
          throw new Error(`Unsupported delivery type: ${channel.type}`);
      }

      logger.info(`Report delivered successfully via ${channel.type}`, {
        resultId: result.id,
        channel: channel.type
      });

    } catch (error) {
      logger.error(`Failed to deliver report via ${channel.type}: ${error.message}`, {
        resultId: result.id,
        channel: channel.type,
        error: error.message
      });
      throw error;
    }
  }

  async deliverViaEmail(result: ReportResult, config: EmailConfiguration): Promise<void> {
    if (!this.emailTransporter) {
      throw new Error('Email transporter not configured');
    }

    logger.info(`Sending report via email`, {
      resultId: result.id,
      recipients: config.to.length,
      hasAttachment: config.attachments
    });

    const attachments = config.attachments ? [{
      filename: result.fileName,
      path: result.filePath
    }] : [];

    const mailOptions = {
      from: process.env.SMTP_FROM_EMAIL,
      to: config.to.join(', '),
      cc: config.cc?.join(', '),
      bcc: config.bcc?.join(', '),
      subject: config.subject,
      html: this.processEmailTemplate(config.body, result),
      attachments
    };

    await this.emailTransporter.sendMail(mailOptions);
    
    logger.info(`Email sent successfully`, {
      resultId: result.id,
      recipients: config.to.length
    });
  }

  async deliverViaFTP(result: ReportResult, config: FTPConfiguration): Promise<void> {
    // For FTP delivery, we would use a library like 'basic-ftp'
    // This is a placeholder implementation
    logger.info(`Uploading report to FTP server`, {
      resultId: result.id,
      host: config.host,
      path: config.path
    });

    try {
      // Import basic-ftp dynamically if available
      const { Client } = await import('basic-ftp');
      const client = new Client();
      
      await client.access({
        host: config.host,
        port: config.port,
        user: config.username,
        password: config.password,
        secure: config.secure
      });

      const remotePath = path.join(config.path, result.fileName).replace(/\\/g, '/');
      await client.uploadFrom(result.filePath, remotePath);
      
      client.close();
      
      logger.info(`File uploaded to FTP successfully`, {
        resultId: result.id,
        remotePath
      });

    } catch (error) {
      logger.error(`FTP upload failed: ${error.message}`, {
        resultId: result.id,
        error: error.message
      });
      throw new Error(`FTP delivery failed: ${error.message}`);
    }
  }

  async deliverViaWebhook(result: ReportResult, config: WebhookConfiguration): Promise<void> {
    logger.info(`Sending report via webhook`, {
      resultId: result.id,
      url: config.url,
      method: config.method
    });

    const headers = { ...config.headers };
    
    // Add authentication headers
    if (config.authentication) {
      switch (config.authentication.type) {
        case 'bearer':
          headers['Authorization'] = `Bearer ${config.authentication.credentials.token}`;
          break;
        case 'basic':
          const credentials = Buffer.from(
            `${config.authentication.credentials.username}:${config.authentication.credentials.password}`
          ).toString('base64');
          headers['Authorization'] = `Basic ${credentials}`;
          break;
        case 'api-key':
          headers[config.authentication.credentials.headerName || 'X-API-Key'] = 
            config.authentication.credentials.apiKey;
          break;
      }
    }

    const payload = {
      reportId: result.id,
      fileName: result.fileName,
      format: result.format,
      fileSize: result.fileSize,
      generatedAt: result.generatedAt,
      downloadUrl: result.downloadUrl,
      metadata: {
        executionId: result.executionId
      }
    };

    try {
      const response = await axios({
        method: config.method,
        url: config.url,
        headers,
        data: payload,
        timeout: 30000
      });

      if (response.status >= 200 && response.status < 300) {
        logger.info(`Webhook delivered successfully`, {
          resultId: result.id,
          status: response.status
        });
      } else {
        throw new Error(`Webhook returned status ${response.status}`);
      }

    } catch (error) {
      logger.error(`Webhook delivery failed: ${error.message}`, {
        resultId: result.id,
        error: error.message
      });
      throw new Error(`Webhook delivery failed: ${error.message}`);
    }
  }

  async deliverViaStorage(result: ReportResult, config: StorageConfiguration): Promise<void> {
    logger.info(`Uploading report to ${config.provider} storage`, {
      resultId: result.id,
      provider: config.provider,
      bucket: config.bucket
    });

    switch (config.provider) {
      case 'aws-s3':
        await this.uploadToS3(result, config);
        break;
      case 'azure-blob':
        await this.uploadToAzureBlob(result, config);
        break;
      case 'gcp-storage':
        await this.uploadToGCPStorage(result, config);
        break;
      case 'local':
        await this.uploadToLocalStorage(result, config);
        break;
      default:
        throw new Error(`Unsupported storage provider: ${config.provider}`);
    }
  }

  async prepareForDownload(result: ReportResult): Promise<void> {
    // Generate download URL (this would typically be served by your API)
    const baseUrl = process.env.API_BASE_URL || 'http://localhost:3000';
    result.downloadUrl = `${baseUrl}/api/reports/download/${result.id}`;
    
    logger.info(`Report prepared for download`, {
      resultId: result.id,
      downloadUrl: result.downloadUrl
    });
  }

  private async uploadToS3(result: ReportResult, config: StorageConfiguration): Promise<void> {
    try {
      // Import AWS SDK dynamically if available
      const { S3Client, PutObjectCommand } = await import('@aws-sdk/client-s3');
      
      const s3Client = new S3Client({
        region: config.credentials.region,
        credentials: {
          accessKeyId: config.credentials.accessKeyId,
          secretAccessKey: config.credentials.secretAccessKey
        }
      });

      const fileContent = await fs.readFile(result.filePath);
      const key = path.join(config.path, result.fileName).replace(/\\/g, '/');

      const command = new PutObjectCommand({
        Bucket: config.bucket,
        Key: key,
        Body: fileContent,
        ContentType: this.getContentType(result.format)
      });

      await s3Client.send(command);
      
      logger.info(`File uploaded to S3 successfully`, {
        resultId: result.id,
        bucket: config.bucket,
        key
      });

    } catch (error) {
      throw new Error(`S3 upload failed: ${error.message}`);
    }
  }

  private async uploadToAzureBlob(result: ReportResult, config: StorageConfiguration): Promise<void> {
    try {
      // Import Azure Storage SDK dynamically if available
      const { BlobServiceClient } = await import('@azure/storage-blob');
      
      const blobServiceClient = BlobServiceClient.fromConnectionString(
        config.credentials.connectionString
      );
      
      const containerClient = blobServiceClient.getContainerClient(config.bucket);
      const blobName = path.join(config.path, result.fileName).replace(/\\/g, '/');
      const blockBlobClient = containerClient.getBlockBlobClient(blobName);

      const fileContent = await fs.readFile(result.filePath);
      
      await blockBlobClient.upload(fileContent, fileContent.length, {
        blobHTTPHeaders: {
          blobContentType: this.getContentType(result.format)
        }
      });
      
      logger.info(`File uploaded to Azure Blob successfully`, {
        resultId: result.id,
        container: config.bucket,
        blobName
      });

    } catch (error) {
      throw new Error(`Azure Blob upload failed: ${error.message}`);
    }
  }

  private async uploadToGCPStorage(result: ReportResult, config: StorageConfiguration): Promise<void> {
    try {
      // Import Google Cloud Storage SDK dynamically if available
      const { Storage } = await import('@google-cloud/storage');
      
      const storage = new Storage({
        projectId: config.credentials.projectId,
        keyFilename: config.credentials.keyFilename
      });
      
      const bucket = storage.bucket(config.bucket);
      const fileName = path.join(config.path, result.fileName).replace(/\\/g, '/');
      const file = bucket.file(fileName);
      
      const fileContent = await fs.readFile(result.filePath);
      
      await file.save(fileContent, {
        metadata: {
          contentType: this.getContentType(result.format)
        }
      });
      
      logger.info(`File uploaded to GCP Storage successfully`, {
        resultId: result.id,
        bucket: config.bucket,
        fileName
      });

    } catch (error) {
      throw new Error(`GCP Storage upload failed: ${error.message}`);
    }
  }

  private async uploadToLocalStorage(result: ReportResult, config: StorageConfiguration): Promise<void> {
    const destinationPath = path.join(config.path, result.fileName);
    await fs.ensureDir(path.dirname(destinationPath));
    await fs.copy(result.filePath, destinationPath);
    
    logger.info(`File copied to local storage successfully`, {
      resultId: result.id,
      destinationPath
    });
  }

  private processEmailTemplate(template: string, result: ReportResult): string {
    return template
      .replace(/{{fileName}}/g, result.fileName)
      .replace(/{{format}}/g, result.format.toUpperCase())
      .replace(/{{fileSize}}/g, this.formatFileSize(result.fileSize))
      .replace(/{{generatedAt}}/g, result.generatedAt.toLocaleString('en-IN'))
      .replace(/{{downloadUrl}}/g, result.downloadUrl || '');
  }

  private formatFileSize(bytes: number): string {
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    if (bytes === 0) return '0 Bytes';
    
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  }

  private getContentType(format: string): string {
    switch (format) {
      case 'pdf':
        return 'application/pdf';
      case 'excel':
        return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      case 'csv':
        return 'text/csv';
      case 'json':
        return 'application/json';
      case 'xml':
        return 'application/xml';
      case 'html':
        return 'text/html';
      default:
        return 'application/octet-stream';
    }
  }

  private initializeEmailTransporter(): void {
    try {
      if (process.env.SMTP_HOST) {
        this.emailTransporter = nodemailer.createTransporter({
          host: process.env.SMTP_HOST,
          port: parseInt(process.env.SMTP_PORT || '587'),
          secure: process.env.SMTP_SECURE === 'true',
          auth: {
            user: process.env.SMTP_USERNAME,
            pass: process.env.SMTP_PASSWORD
          },
          tls: {
            rejectUnauthorized: process.env.SMTP_TLS_REJECT_UNAUTHORIZED !== 'false'
          }
        });

        logger.info('Email transporter initialized');
      } else {
        logger.warn('SMTP configuration not found. Email delivery will be unavailable.');
      }
    } catch (error) {
      logger.error(`Failed to initialize email transporter: ${error.message}`);
    }
  }

  // Public method to test email configuration
  async testEmailConfiguration(): Promise<boolean> {
    if (!this.emailTransporter) {
      return false;
    }

    try {
      await this.emailTransporter.verify();
      logger.info('Email configuration test successful');
      return true;
    } catch (error) {
      logger.error(`Email configuration test failed: ${error.message}`);
      return false;
    }
  }

  // Public method to get delivery channel status
  async getDeliveryChannelStatus(channel: DeliveryChannel): Promise<{
    type: string;
    isConfigured: boolean;
    lastTest?: Date;
    error?: string;
  }> {
    const status = {
      type: channel.type,
      isConfigured: false,
      lastTest: new Date()
    };

    try {
      switch (channel.type) {
        case 'email':
          status.isConfigured = await this.testEmailConfiguration();
          break;
        case 'ftp':
          status.isConfigured = await this.testFTPConfiguration(channel.configuration.ftp!);
          break;
        case 'webhook':
          status.isConfigured = await this.testWebhookConfiguration(channel.configuration.webhook!);
          break;
        case 'storage':
          status.isConfigured = await this.testStorageConfiguration(channel.configuration.storage!);
          break;
        case 'download':
          status.isConfigured = true; // Always available
          break;
      }
    } catch (error) {
      status.isConfigured = false;
      (status as any).error = error.message;
    }

    return status;
  }

  private async testFTPConfiguration(config: FTPConfiguration): Promise<boolean> {
    try {
      const { Client } = await import('basic-ftp');
      const client = new Client();
      
      await client.access({
        host: config.host,
        port: config.port,
        user: config.username,
        password: config.password,
        secure: config.secure
      });
      
      client.close();
      return true;
    } catch (error) {
      return false;
    }
  }

  private async testWebhookConfiguration(config: WebhookConfiguration): Promise<boolean> {
    try {
      const headers = { ...config.headers };
      
      if (config.authentication) {
        switch (config.authentication.type) {
          case 'bearer':
            headers['Authorization'] = `Bearer ${config.authentication.credentials.token}`;
            break;
          case 'basic':
            const credentials = Buffer.from(
              `${config.authentication.credentials.username}:${config.authentication.credentials.password}`
            ).toString('base64');
            headers['Authorization'] = `Basic ${credentials}`;
            break;
          case 'api-key':
            headers[config.authentication.credentials.headerName || 'X-API-Key'] = 
              config.authentication.credentials.apiKey;
            break;
        }
      }

      const response = await axios({
        method: 'HEAD',
        url: config.url,
        headers,
        timeout: 10000
      });

      return response.status < 400;
    } catch (error) {
      return false;
    }
  }

  private async testStorageConfiguration(config: StorageConfiguration): Promise<boolean> {
    try {
      switch (config.provider) {
        case 'aws-s3':
          const { S3Client, HeadBucketCommand } = await import('@aws-sdk/client-s3');
          const s3Client = new S3Client({
            region: config.credentials.region,
            credentials: {
              accessKeyId: config.credentials.accessKeyId,
              secretAccessKey: config.credentials.secretAccessKey
            }
          });
          await s3Client.send(new HeadBucketCommand({ Bucket: config.bucket }));
          return true;
          
        case 'local':
          return await fs.pathExists(config.path);
          
        default:
          return true; // Assume other providers are configured correctly
      }
    } catch (error) {
      return false;
    }
  }
}
