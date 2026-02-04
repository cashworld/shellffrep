import React, { useRef, useState } from 'react';
import { UploadCloud, Image as ImageIcon, Music, AlertCircle, XCircle } from 'lucide-react';

interface UploadFieldProps {
  label: string;
  accept: string;
  type: 'image' | 'audio';
  onChange: (file: File | null) => void;
}

export const UploadField: React.FC<UploadFieldProps> = ({ label, accept, type, onChange }) => {
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const validateFile = (file: File): boolean => {
    setError(null);
    
    // 1. Check Mime Type / Extension based on accept string
    const acceptedTypes = accept.split(',').map(t => t.trim().toLowerCase());
    const fileType = file.type.toLowerCase();
    const fileExt = `.${file.name.split('.').pop()?.toLowerCase()}`;
    
    const isTypeAccepted = acceptedTypes.some(t => {
      if (t.startsWith('.')) return t === fileExt;
      if (t.endsWith('/*')) {
        const prefix = t.split('/')[0];
        return fileType.startsWith(prefix);
      }
      return t === fileType;
    });

    if (!isTypeAccepted) {
      setError(`Invalid file type. Accepted: ${accept}`);
      return false;
    }

    // 2. Check size (5MB for images, 50MB for audio/video)
    const maxSize = type === 'image' ? 5 * 1024 * 1024 : 100 * 1024 * 1024;
    if (file.size > maxSize) {
      setError(`File too large. Max size: ${maxSize / (1024 * 1024)}MB`);
      return false;
    }

    return true;
  };

  const handleFile = (file: File) => {
    if (validateFile(file)) {
      setFileName(file.name);
      onChange(file);
    } else {
      setFileName(null);
      onChange(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-2 ml-1">
        <label className="text-xs font-medium text-shellff-neutral uppercase tracking-wider">{label}</label>
        {error && <span className="text-[10px] text-red-500 font-bold flex items-center gap-1"><AlertCircle size={10}/> {error}</span>}
      </div>
      <div 
        className={`relative border-2 border-dashed rounded-2xl p-8 transition-all text-center cursor-pointer group
          ${isDragging 
            ? 'border-shellff-teal bg-shellff-teal/5 scale-[1.01] shadow-glow-teal z-10' 
            : error 
              ? 'border-red-500/50 bg-red-500/5 animate-shake' 
              : 'border-shellff-gray bg-shellff-surface hover:border-shellff-purple hover:bg-shellff-surface/80'
          }
          ${fileName ? 'border-shellff-teal/40 bg-shellff-teal/5' : ''}
        `}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
      >
        <input 
          type="file" 
          ref={inputRef} 
          className="hidden" 
          accept={accept} 
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} 
        />
        
        <div className="flex flex-col items-center justify-center gap-3">
          <div className={`h-14 w-14 rounded-full flex items-center justify-center transition-all duration-300 shadow-xl
            ${isDragging ? 'bg-shellff-teal text-shellff-dark' : 
              fileName ? 'bg-shellff-teal text-shellff-dark rotate-12' : 
              error ? 'bg-red-500 text-white' :
              'bg-shellff-gray text-shellff-neutral group-hover:text-white group-hover:bg-shellff-purple'}`}>
             {type === 'image' ? <ImageIcon size={28} /> : <Music size={28} />}
          </div>
          
          <div className="space-y-1">
            {fileName ? (
              <>
                <p className="text-sm font-bold text-white truncate max-w-[240px] mx-auto">{fileName}</p>
                <p className="text-xs text-shellff-teal font-medium">Ready for upload</p>
              </>
            ) : (
              <>
                <p className="text-sm font-bold text-white group-hover:text-shellff-purple transition-colors">
                  {isDragging ? 'Drop it here!' : 'Click or Drag to Upload'}
                </p>
                <p className="text-xs text-shellff-neutral">
                  {type === 'image' ? 'JPG, PNG up to 5MB' : 'MP3, WAV, FLAC up to 100MB'}
                </p>
              </>
            )}
          </div>
          
          {fileName && (
            <button 
                onClick={(e) => { e.stopPropagation(); setFileName(null); setError(null); onChange(null); if(inputRef.current) inputRef.current.value = ''; }}
                className="absolute top-2 right-2 p-1.5 text-shellff-neutral hover:text-red-500 transition-colors"
                title="Remove file"
            >
                <XCircle size={18} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};