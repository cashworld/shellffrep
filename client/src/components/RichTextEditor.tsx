
import React, { useRef, useEffect, useState } from 'react';
import { Bold, Italic, Underline, Link, Image, List, AlignLeft, AlignCenter, AlignRight } from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({ value, onChange, placeholder, className = '' }) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const [isFocused, setIsFocused] = useState(false);

  // Sync initial value only if empty (prevent cursor jumps)
  useEffect(() => {
    if (contentRef.current && contentRef.current.innerHTML !== value) {
       // Only sync if vastly different or empty to avoid loop
       if (!contentRef.current.innerHTML && value) {
           contentRef.current.innerHTML = value;
       }
    }
  }, []);

  const handleInput = () => {
    if (contentRef.current) {
      const html = contentRef.current.innerHTML;
      onChange(html);
    }
  };

  const exec = (command: string, arg: string | undefined = undefined) => {
    // Ensure focus is in the editor before executing
    if (contentRef.current) {
        contentRef.current.focus();
    }
    document.execCommand(command, false, arg);
    handleInput();
  };

  const ToolbarButton = ({ icon: Icon, cmd, arg, active }: any) => (
    <button
      type="button"
      onMouseDown={(e) => {
          e.preventDefault(); // Critical: prevents button from stealing focus
          exec(cmd, arg);
      }}
      className={`p-1.5 rounded hover:bg-white/10 transition-colors ${active ? 'text-shellff-purple' : 'text-shellff-neutral'}`}
    >
      <Icon size={16} />
    </button>
  );

  // Helper to handle prompt-based commands
  const handlePromptCommand = (e: React.MouseEvent, command: string, promptText: string) => {
      e.preventDefault(); // Prevent focus loss on click
      
      // 1. Save selection
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;
      const range = selection.getRangeAt(0);

      // 2. Prompt (Blocking)
      // Note: In standard browser behavior, prompt blocks the UI but might clear selection visually.
      // We rely on range persistence or re-selection.
      const input = prompt(promptText);

      // 3. Restore and Execute
      if (input) {
          if (contentRef.current) contentRef.current.focus();
          selection.removeAllRanges();
          selection.addRange(range);
          document.execCommand(command, false, input);
          handleInput();
      }
  };

  return (
    <div 
        className={`flex flex-col bg-shellff-dark border border-shellff-gray rounded-xl overflow-hidden min-h-[200px] ${className} ${isFocused ? 'ring-1 ring-shellff-teal border-shellff-teal' : ''}`}
        // 'resize-y' works on block elements with overflow
        style={{ resize: 'vertical', overflow: 'hidden', display: 'flex' }} 
    >
      <div className="flex items-center gap-1 p-2 bg-shellff-surface border-b border-shellff-gray overflow-x-auto shrink-0">
        <ToolbarButton icon={Bold} cmd="bold" />
        <ToolbarButton icon={Italic} cmd="italic" />
        <ToolbarButton icon={Underline} cmd="underline" />
        <div className="w-px h-4 bg-shellff-gray mx-1" />
        <ToolbarButton icon={AlignLeft} cmd="justifyLeft" />
        <ToolbarButton icon={AlignCenter} cmd="justifyCenter" />
        <ToolbarButton icon={AlignRight} cmd="justifyRight" />
        <div className="w-px h-4 bg-shellff-gray mx-1" />
        <ToolbarButton icon={List} cmd="insertUnorderedList" />
        
        <button 
            type="button" 
            onMouseDown={(e) => handlePromptCommand(e, 'createLink', 'Enter Link URL:')} 
            className="p-1.5 text-shellff-neutral hover:text-white"
        >
            <Link size={16}/>
        </button>
        <button 
            type="button" 
            onMouseDown={(e) => handlePromptCommand(e, 'insertImage', 'Enter Image URL:')} 
            className="p-1.5 text-shellff-neutral hover:text-white"
        >
            <Image size={16}/>
        </button>
      </div>
      
      <div
        ref={contentRef}
        className="flex-1 p-4 outline-none text-white text-sm overflow-y-auto"
        contentEditable
        onInput={handleInput}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        style={{ whiteSpace: 'pre-wrap' }}
      ></div>
      
      {!value && !isFocused && (
          <div className="absolute top-[50px] left-4 text-shellff-neutral/50 pointer-events-none text-sm">
              {placeholder || 'Start typing...'}
          </div>
      )}
      
      {/* Visual Resize Handle Indicator (Native resize handle might be hard to see in dark mode) */}
      <div className="h-4 bg-shellff-surface border-t border-shellff-gray flex items-center justify-center cursor-ns-resize shrink-0 opacity-50 hover:opacity-100">
          <div className="w-8 h-1 bg-shellff-neutral rounded-full"></div>
      </div>
    </div>
  );
};
