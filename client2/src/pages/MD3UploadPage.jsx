// src/pages/MD3UploadPage.jsx - Material Design 3 Upload Page
import React, { useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, CircleCheckBig, FileText, LoaderCircle, Upload } from 'lucide-react';
import API from '../config/api';
import { useGamification } from '../contexts/GamificationContext';
import analyticsService from '../services/analytics';
import GoogleDriveUploader from '../components/cloud/GoogleDriveUploader';
import {
  MD3Card,
  MD3Button,
  MD3TextField,
  MD3Chip,
  MD3Progress,
  MD3Surface,
  useSnackbar
} from '../components/Material3';
import './MD3UploadPage.css';

const MD3UploadPage = ({ embedded = false, analyticsSource = 'upload_page' }) => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const fileInputId = `book-upload-${useId().replace(/:/g, '')}`;
  const { showSnackbar } = useSnackbar();
  const { trackAction } = useGamification();
  
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [_isUploading, setIsUploading] = useState(false);
  
  // State for file handling
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadSource, setUploadSource] = useState('local'); // 'local' or 'google-drive'
  const [externalFilePath, setExternalFilePath] = useState(null); // Stores Supabase path for Drive files
  const [originalFileName, setOriginalFileName] = useState(''); 

  const [uploadStep, setUploadStep] = useState('select'); // select, details, uploading, complete
  const [formData, setFormData] = useState({
    title: '',
    author: '',
    genre: '',
    language: '',
    description: ''
  });
  const [formErrors, setFormErrors] = useState({});

  const LANGUAGE_OPTIONS = ['En', 'Sp', 'Other'];

  // Handle local file selection
  const handleFileSelect = (file) => {
    if (!file) return;

    // Validate file type
    const allowedTypes = ['application/pdf', 'application/epub+zip'];
    if (!allowedTypes.includes(file.type)) {
      analyticsService.trackEvent('upload_validation_failed', {
        category: 'core_funnel',
        source: analyticsSource,
        upload_source: 'local',
        error_code: 'unsupported_file_type',
        count: 1
      });
      showSnackbar({
        message: 'Please select a PDF or EPUB file',
        variant: 'error'
      });
      return;
    }

    // Validate file size
    const maxSize = 50 * 1024 * 1024; // 50MB
    if (file.size > maxSize) {
      analyticsService.trackEvent('upload_validation_failed', {
        category: 'core_funnel',
        source: analyticsSource,
        upload_source: 'local',
        error_code: 'file_too_large',
        count: 1
      });
      showSnackbar({
        message: 'File size should be under 50MB',
        variant: 'error'
      });
      return;
    }

    setSelectedFile(file);
    setOriginalFileName(file.name);
    setUploadSource('local');
    setExternalFilePath(null);
    setUploadStep('details');

    // Auto-extract metadata from filename
    const fileName = file.name.replace(/\.(pdf|epub)$/i, '');
    const titleGuess = fileName.replace(/[-_]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    setFormData(prev => ({ ...prev, title: titleGuess }));
  };

  // Handle Google Drive Success
  const handleDriveUploadSuccess = (result) => {
    // result contains { path, filename, originalName, mimeType }
    
    // Note: The file is ALREADY uploaded to Supabase by the component at this stage.
    // We just need to save the metadata to the database.
    
    setSelectedFile(null); // No local file
    setExternalFilePath(result.path); // Save the Supabase storage path
    setOriginalFileName(result.originalName);
    setUploadSource('google-drive');
    
    // Auto-extract metadata
    const titleGuess = result.originalName.replace(/\.(pdf|epub)$/i, '').replace(/[-_]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    
    setFormData(prev => ({ ...prev, title: titleGuess }));
    setUploadStep('details');
    
    showSnackbar({
        message: 'File imported from Drive. Please confirm details to finish.',
        variant: 'success'
    });
  };

  // Handle drag and drop
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  // Handle upload (or Metadata save for Drive files)
  const handleUpload = async (event) => {
    event?.preventDefault();
    const validationErrors = {};
    if (!formData.title.trim()) validationErrors.title = 'Enter a book title.';
    if (!formData.author.trim()) validationErrors.author = 'Enter the author name.';
    if (!selectedFile && !externalFilePath) validationErrors.file = 'Choose a PDF or EPUB file.';
    setFormErrors(validationErrors);

    // Check validation: need a title, author, and EITHER a local file OR a drive path
    if (Object.keys(validationErrors).length > 0) {
      analyticsService.trackEvent('upload_validation_failed', {
        category: 'core_funnel',
        source: analyticsSource,
        upload_source: uploadSource,
        error_code: 'required_fields',
        count: Object.keys(validationErrors).length
      });
      showSnackbar({
        message: 'Please fill in the required fields',
        variant: 'error'
      });
      return;
    }

    setIsUploading(true);
    setUploadStep('uploading');
    setUploadProgress(0);
    const selectedSize = selectedFile?.size || 0;
    const fileSizeBucket = selectedSize === 0
      ? 'unknown'
      : selectedSize < 5_000_000 ? 'under_5mb'
        : selectedSize < 25_000_000 ? '5mb_to_25mb' : 'over_25mb';
    analyticsService.trackEvent('upload_started', {
      category: 'core_funnel',
      source: analyticsSource,
      upload_source: uploadSource,
      file_type: selectedFile?.type || 'remote_file',
      file_size_bucket: fileSizeBucket
    });

    try {
      const uploadData = new FormData();
      
      // Basic Metadata
      uploadData.append('title', formData.title.trim());
      uploadData.append('author', formData.author.trim());
      uploadData.append('genre', formData.genre.trim());
      if (formData.language.trim()) {
        uploadData.append('language', formData.language.trim());
      }
      if (formData.description.trim()) {
        uploadData.append('description', formData.description.trim());
      }

      // Handle File Source
      if (uploadSource === 'google-drive' && externalFilePath) {
        // For Drive, we send the path that was already uploaded to Supabase
        uploadData.append('fileUrl', externalFilePath);
        uploadData.append('uploadSource', 'google-drive');
        // Fake progress for UX since file is already on server
        setUploadProgress(100); 
      } else if (selectedFile) {
        // For Local, we stream the file now
        uploadData.append('book', selectedFile);
        uploadData.append('uploadSource', 'local');
      }

      const response = await API.post('/books/upload', uploadData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          // Only track real progress for local uploads
          if (uploadSource === 'local') {
            const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadProgress(percentCompleted);
          }
        },
      });

      const uploadedBook = response.data;
      setIsUploading(false);
      setUploadStep('complete');
      analyticsService.trackEvent('upload_completed', {
        category: 'core_funnel',
        source: analyticsSource,
        upload_source: uploadSource,
        file_type: selectedFile?.type || 'remote_file',
        file_size_bucket: fileSizeBucket,
        outcome: 'saved'
      });

      // Track book upload action for gamification
      try {
        await trackAction('book_uploaded', {
          bookId: uploadedBook.id,
          fileType: selectedFile ? selectedFile.type : 'application/pdf', // Fallback for drive
          fileSize: selectedFile ? selectedFile.size : 0,
          source: uploadSource
        });
        console.warn('✅ Book upload tracked successfully - 25 points awarded');
      } catch (trackError) {
        console.error('Failed to track book upload:', trackError);
      }

      showSnackbar({
        message: `"${uploadedBook.title}" saved successfully! +25 points earned!`,
        variant: 'success'
      });

      // Navigate after a short delay
      setTimeout(() => {
        navigate('/library');
      }, 2000);

    } catch (error) {
      console.error('Upload error:', error);
      
      setIsUploading(false);
      setUploadStep('select'); // Go back to start on error? Or maybe details?
      
      const errorMessage = error.response?.data?.error || 
                           error.response?.data?.details || 
                           error.message || 
                           'Upload failed. Please try again.';
      
      showSnackbar({
        message: `Upload failed: ${errorMessage}`,
        variant: 'error'
      });
    }
  };

  const resetUpload = () => {
    setSelectedFile(null);
    setExternalFilePath(null);
    setOriginalFileName('');
    setUploadSource('local');
    setUploadStep('select');
    setUploadProgress(0);
    setIsUploading(false);
    setFormErrors({});
    setFormData({ title: '', author: '', genre: '', language: '', description: '' });
  };

  // Helper to display file size nicely
  const displayFileSize = () => {
    if (selectedFile) {
        return `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB`;
    }
    return 'Imported from Drive';
  };

  return (
    <div className="md3-upload-page">
      <div className="md3-upload-container">
        
        {/* Library owns the surrounding heading when this flow is embedded. */}
        {!embedded && (
          <div className="md3-upload-header">
            <h1 className="md-display-small">Upload Book</h1>
            <p className="md-body-large on-surface-variant">
              Add a new book to your digital library
            </p>
          </div>
        )}

        {/* Progress Steps */}
        <div className="md3-upload-steps">
          {['Select File', 'Book Details', 'Uploading', 'Complete'].map((label, index) => {
            const steps = ['select', 'details', 'uploading', 'complete'];
            const currentIndex = steps.indexOf(uploadStep);
            const isActive = index === currentIndex;
            const isComplete = index < currentIndex;
            
            return (
              <div key={label} className="md3-step">
                <div className={`md3-step-indicator ${isActive ? 'active' : ''} ${isComplete ? 'complete' : ''}`}>
                  {isComplete ? '✓' : index + 1}
                </div>
                <span className={`md3-step-label md-label-small ${isActive ? 'active' : ''}`}>
                  {label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Step Content */}
        <MD3Card className="md3-upload-content">
          
          {/* Step 1: File Selection */}
          {uploadStep === 'select' && (
            <div className="md3-upload-select">
              <div
                className={`md3-dropzone ${dragActive ? 'active' : ''}`}
                role="group"
                aria-label="Book file upload"
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
              >
                <div className="md3-dropzone-content">
                  <BookOpen className="md3-dropzone-icon" size={56} strokeWidth={1.5} aria-hidden="true" />
                  <h3 className="md-title-large">
                    {dragActive ? 'Drop your book here' : 'Choose or drag a file to upload'}
                  </h3>
                  <p className="md-body-medium on-surface-variant">
                    Supports PDF and EPUB formats up to 50MB
                  </p>
                  <MD3Button
                    variant="filled"
                    className="md3-upload-button"
                    leadingIcon={<Upload size={20} />}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Choose File
                  </MD3Button>
                </div>
                <label htmlFor={fileInputId} className="sr-only">Book file</label>
                <input
                  ref={fileInputRef}
                  id={fileInputId}
                  type="file"
                  accept=".pdf,.epub"
                  onChange={(e) => handleFileSelect(e.target.files[0])}
                  style={{ display: 'none' }}
                />
                {formErrors.file && <p role="alert">{formErrors.file}</p>}
              </div>

              {/* Cloud Storage Import Options */}
              <div className="md3-upload-divider">
                <span className="divider-line"></span>
                <span className="divider-text">or import from</span>
                <span className="divider-line"></span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <GoogleDriveUploader
                    onUploadSuccess={handleDriveUploadSuccess}
                    onUploadStart={() => {
                        // Optional: show loading state
                        showSnackbar({ message: 'Connecting to Google Drive...', variant: 'info' });
                    }}
                    onError={(error) => {
                        showSnackbar({
                            message: `Import failed: ${error}`,
                            variant: 'error'
                        });
                    }}
                />
              </div>
            </div>
          )}

          {/* Step 2: Book Details */}
          {uploadStep === 'details' && (
            <form className="md3-upload-details" onSubmit={handleUpload} noValidate>
              <div className="md3-file-preview">
                <MD3Surface className="md3-file-info">
                  <FileText className="file-icon" size={32} aria-hidden="true" />
                  <div>
                    <p className="md-label-large">{originalFileName}</p>
                    <p className="md-label-small on-surface-variant">
                      {displayFileSize()}
                    </p>
                    {uploadSource === 'google-drive' && (
                        <MD3Chip label="Via Google Drive" icon="cloud" />
                    )}
                  </div>
                </MD3Surface>
              </div>

              <div className="md3-form-grid">
                <MD3TextField
                  label="Title"
                  value={formData.title}
                  onChange={(e) => {
                    setFormData(prev => ({ ...prev, title: e.target.value }));
                    setFormErrors(prev => ({ ...prev, title: undefined }));
                  }}
                  required
                  error={Boolean(formErrors.title)}
                  errorText={formErrors.title}
                  fullWidth
                />

                <MD3TextField
                  label="Author"
                  value={formData.author}
                  onChange={(e) => {
                    setFormData(prev => ({ ...prev, author: e.target.value }));
                    setFormErrors(prev => ({ ...prev, author: undefined }));
                  }}
                  required
                  error={Boolean(formErrors.author)}
                  errorText={formErrors.author}
                  fullWidth
                />
                
                <div className="md3-select-field">
                  <label className="md3-select-label" htmlFor="upload-genre">Genre</label>
                  <select
                    id="upload-genre"
                    value={formData.genre}
                    onChange={(e) => setFormData(prev => ({ ...prev, genre: e.target.value }))}
                    className="md3-select"
                  >
                    <option value="">Select genre</option>
                    <option value="Fiction">Fiction</option>
                    <option value="Non-Fiction">Non-Fiction</option>
                    <option value="Science Fiction">Science Fiction</option>
                    <option value="Fantasy">Fantasy</option>
                    <option value="Mystery">Mystery</option>
                    <option value="Psychology">Psychology</option>
                    <option value="Romance">Romance</option>
                    <option value="Horror">Horror</option>
                    <option value="Biography">Biography</option>
                    <option value="History">History</option>
                    <option value="Self-Help">Self-Help</option>
                    <option value="Business">Business</option>
                    <option value="Children">Children</option>
                    <option value="Young Adult">Young Adult</option>
                    <option value="Poetry">Poetry</option>
                    <option value="Drama">Drama</option>
                    <option value="Comedy">Comedy</option>
                    <option value="Philosophy">Philosophy</option>
                    <option value="Religion">Religion</option>
                    <option value="Christian">Christian</option>
                    <option value="Science">Science</option>
                    <option value="Technology">Technology</option>
                    <option value="Travel">Travel</option>
                    <option value="Cooking">Cooking</option>
                    <option value="Art">Art</option>
                    <option value="Music">Music</option>
                    <option value="Sports">Sports</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="md3-select-field">
                  <label className="md3-select-label" htmlFor="upload-language">Language</label>
                  <select
                    id="upload-language"
                    value={formData.language}
                    onChange={(e) => setFormData(prev => ({ ...prev, language: e.target.value }))}
                    className="md3-select"
                  >
                    <option value="">Select language</option>
                    {LANGUAGE_OPTIONS.map(option => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                
                <MD3TextField
                  label="Description"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  multiline
                  rows={3}
                  fullWidth
                />
              </div>

              <div className="md3-upload-actions">
                <MD3Button variant="text" onClick={resetUpload}>
                  Back
                </MD3Button>
                <MD3Button
                  variant="filled"
                  type="submit"
                >
                  {uploadSource === 'google-drive' ? 'Save Book' : 'Upload Book'}
                </MD3Button>
              </div>
            </form>
          )}

          {/* Step 3: Uploading */}
          {uploadStep === 'uploading' && (
            <div className="md3-upload-progress" role="status" aria-live="polite">
              <LoaderCircle className="md3-progress-icon" size={56} aria-hidden="true" />
              <h3 className="md-title-large">
                  {uploadSource === 'google-drive' ? 'Saving Details' : 'Uploading Your Book'}
              </h3>
              <p className="md-body-medium on-surface-variant">
                Please wait while we process your book...
              </p>
              <MD3Progress value={uploadProgress} />
              <p className="md-label-medium">{uploadProgress}% complete</p>
            </div>
          )}

          {/* Step 4: Complete */}
          {uploadStep === 'complete' && (
            <div className="md3-upload-complete" role="status" aria-live="polite">
              <CircleCheckBig className="md3-success-icon" size={56} aria-hidden="true" />
              <h3 className="md-title-large">Upload Complete!</h3>
              <p className="md-body-medium on-surface-variant">
                Your book has been added to your library
              </p>
              <div className="md3-upload-actions">
                <MD3Button variant="text" onClick={resetUpload}>
                  Upload Another
                </MD3Button>
                <MD3Button variant="filled" onClick={() => navigate('/library')}>
                  Go to Library
                </MD3Button>
              </div>
            </div>
          )}
        </MD3Card>
      </div>
    </div>
  );
};

export default MD3UploadPage;
