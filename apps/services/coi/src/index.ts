import app from './app';
import COISystemDemo from './demo/coiSystemDemo';

// Export main components for external use
export { COIService } from './services/coiService';
export { COIDeclarationService } from './services/coiDeclarationService';
export { COIApprovalService } from './services/coiApprovalService';
export { COIDetectionService } from './services/coiDetectionService';
export { COIBlockingService } from './services/coiBlockingService';
export * from './types/coi';
export { COISystemDemo };

// Default export is the Express app
export default app;

console.log('✅ COI Service initialized and ready for use');
