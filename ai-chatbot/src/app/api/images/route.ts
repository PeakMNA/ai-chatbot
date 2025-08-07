import { NextRequest, NextResponse } from 'next/server';

export interface ImageUploadResponse {
  success: boolean;
  image: {
    id: string;
    filename: string;
    size: number;
    type: string;
    base64: string;
    preview: string;
  };
  error?: string;
}

export interface ImageValidationResult {
  isValid: boolean;
  error?: string;
  size?: number;
  type?: string;
}

// Maximum file size: 10MB
const MAX_FILE_SIZE = 10 * 1024 * 1024;

// Allowed image types
const ALLOWED_TYPES = [
  'image/jpeg',
  'image/jpg', 
  'image/png',
  'image/gif',
  'image/webp',
  'image/bmp',
  'image/tiff'
];

// POST /api/images - Upload and process image
export async function POST(request: NextRequest) {
  try {
    // Check if request has form data
    const contentType = request.headers.get('content-type') || '';
    
    if (!contentType.includes('multipart/form-data')) {
      return NextResponse.json(
        { error: 'Request must be multipart/form-data' },
        { status: 400 }
      );
    }

    // Parse form data
    const formData = await request.formData();
    const file = formData.get('image') as File;

    if (!file) {
      return NextResponse.json(
        { error: 'No image file provided' },
        { status: 400 }
      );
    }

    // Validate file
    const validation = validateImageFile(file);
    if (!validation.isValid) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      );
    }

    // Convert to base64
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const base64 = buffer.toString('base64');
    const base64WithPrefix = `data:${file.type};base64,${base64}`;

    // Generate unique ID for image
    const imageId = generateImageId();

    // Create preview URL (for client-side display)
    const preview = base64WithPrefix;

    const response: ImageUploadResponse = {
      success: true,
      image: {
        id: imageId,
        filename: file.name,
        size: file.size,
        type: file.type,
        base64: base64WithPrefix,
        preview,
      },
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Image upload API error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to process image upload',
        details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
      },
      { status: 500 }
    );
  }
}

// POST /api/images/validate - Validate image without uploading
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { base64Data } = body;

    if (!base64Data || typeof base64Data !== 'string') {
      return NextResponse.json(
        { error: 'Base64 data is required' },
        { status: 400 }
      );
    }

    // Validate base64 image data
    const validation = validateBase64Image(base64Data);
    
    return NextResponse.json({
      isValid: validation.isValid,
      error: validation.error,
      size: validation.size,
      type: validation.type,
    });

  } catch (error) {
    console.error('Image validation API error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to validate image',
        details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : String(error)) : undefined
      },
      { status: 500 }
    );
  }
}

/**
 * Validate uploaded file
 */
function validateImageFile(file: File): ImageValidationResult {
  // Check file size
  if (file.size > MAX_FILE_SIZE) {
    return {
      isValid: false,
      error: `File too large. Maximum size is ${Math.round(MAX_FILE_SIZE / (1024 * 1024))}MB`,
    };
  }

  // Check file type
  if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
    return {
      isValid: false,
      error: `Unsupported file type. Allowed types: ${ALLOWED_TYPES.join(', ')}`,
    };
  }

  // Check if file has content
  if (file.size === 0) {
    return {
      isValid: false,
      error: 'File is empty',
    };
  }

  return {
    isValid: true,
    size: file.size,
    type: file.type,
  };
}

/**
 * Validate base64 image data
 */
function validateBase64Image(base64Data: string): ImageValidationResult {
  try {
    // Extract data URL components
    const dataUrlMatch = base64Data.match(/^data:([a-zA-Z0-9][a-zA-Z0-9\/+]*);base64,(.+)$/);
    
    if (!dataUrlMatch) {
      return {
        isValid: false,
        error: 'Invalid data URL format',
      };
    }

    const [, mimeType, base64Content] = dataUrlMatch;

    // Validate MIME type
    if (!ALLOWED_TYPES.includes(mimeType.toLowerCase())) {
      return {
        isValid: false,
        error: `Unsupported image type: ${mimeType}`,
      };
    }

    // Validate base64 content
    if (!base64Content || base64Content.length === 0) {
      return {
        isValid: false,
        error: 'No image data provided',
      };
    }

    // Check if base64 is valid
    let buffer: Buffer;
    try {
      buffer = Buffer.from(base64Content, 'base64');
    } catch (error) {
      return {
        isValid: false,
        error: 'Invalid base64 encoding',
      };
    }

    // Check file size
    const size = buffer.length;
    if (size > MAX_FILE_SIZE) {
      return {
        isValid: false,
        error: `Image too large. Maximum size is ${Math.round(MAX_FILE_SIZE / (1024 * 1024))}MB`,
      };
    }

    if (size === 0) {
      return {
        isValid: false,
        error: 'Image data is empty',
      };
    }

    // Additional validation: Check if it's a valid image by examining headers
    const isValidImage = validateImageHeaders(buffer, mimeType);
    if (!isValidImage) {
      return {
        isValid: false,
        error: 'Invalid image data or corrupted file',
      };
    }

    return {
      isValid: true,
      size,
      type: mimeType,
    };

  } catch (error) {
    return {
      isValid: false,
      error: 'Failed to validate base64 image data',
    };
  }
}

/**
 * Validate image by checking file headers/magic numbers
 */
function validateImageHeaders(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 8) return false;

  const firstBytes = buffer.subarray(0, 8);

  switch (mimeType.toLowerCase()) {
    case 'image/jpeg':
    case 'image/jpg':
      return firstBytes[0] === 0xFF && firstBytes[1] === 0xD8;
    
    case 'image/png':
      return firstBytes[0] === 0x89 && firstBytes[1] === 0x50 && 
             firstBytes[2] === 0x4E && firstBytes[3] === 0x47;
    
    case 'image/gif':
      return (firstBytes[0] === 0x47 && firstBytes[1] === 0x49 && firstBytes[2] === 0x46);
    
    case 'image/webp':
      return firstBytes[0] === 0x52 && firstBytes[1] === 0x49 && 
             firstBytes[2] === 0x46 && firstBytes[3] === 0x46 &&
             firstBytes.subarray(8, 12).toString() === 'WEBP';
    
    case 'image/bmp':
      return firstBytes[0] === 0x42 && firstBytes[1] === 0x4D;
    
    case 'image/tiff':
      return (firstBytes[0] === 0x49 && firstBytes[1] === 0x49 && firstBytes[2] === 0x2A && firstBytes[3] === 0x00) ||
             (firstBytes[0] === 0x4D && firstBytes[1] === 0x4D && firstBytes[2] === 0x00 && firstBytes[3] === 0x2A);
    
    default:
      return false;
  }
}

/**
 * Generate unique image ID
 */
function generateImageId(): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 15);
  return `img_${timestamp}_${random}`;
}

/**
 * Get image information without processing (internal utility)
 */
function getImageInfo(base64Data: string): {
  size: number;
  type: string;
  dimensions?: { width: number; height: number };
} | null {
  try {
    const dataUrlMatch = base64Data.match(/^data:([a-zA-Z0-9][a-zA-Z0-9\/+]*);base64,(.+)$/);
    if (!dataUrlMatch) return null;

    const [, mimeType, base64Content] = dataUrlMatch;
    const buffer = Buffer.from(base64Content, 'base64');

    return {
      size: buffer.length,
      type: mimeType,
      // Note: Getting actual dimensions would require additional image processing libraries
      // For now, we just return size and type
    };
  } catch {
    return null;
  }
}

// Handle preflight requests for CORS
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, PUT, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}