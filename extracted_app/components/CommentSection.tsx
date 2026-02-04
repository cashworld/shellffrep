
import React, { useState, useEffect, useRef } from 'react';
import { Send, Heart, MoreVertical, Flag, Trash2, MessageSquare, ThumbsUp, Mic, X, StopCircle, Play, Pause } from 'lucide-react';
import { Comment, User } from '../types';
import { apiClient } from '../services/api';
import { Button } from './Button';

interface CommentSectionProps {
    trackId: string;
    isOpen: boolean;
    onClose: () => void;
    user: User;
}

export const CommentSection: React.FC<CommentSectionProps> = ({ trackId, isOpen, onClose, user }) => {
    const [comments, setComments] = useState<Comment[]>([]);
    const [newComment, setNewComment] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    
    // Voice Note State
    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
    const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

    useEffect(() => {
        if (isOpen && trackId) {
            loadComments();
        }
        return () => { stopRecording(); if (audioPlayerRef.current) audioPlayerRef.current.pause(); };
    }, [isOpen, trackId]);

    const loadComments = async () => {
        setIsLoading(true);
        try {
            const data = await apiClient.get<Comment[]>(`/comments/${trackId}`);
            setComments(Array.isArray(data) ? data : []);
        } catch (e) {
            console.error("Failed to load comments", e);
        } finally {
            setIsLoading(false);
        }
    };

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const recorder = new MediaRecorder(stream);
            mediaRecorderRef.current = recorder;
            chunksRef.current = [];

            recorder.ondataavailable = (e) => {
                if (e.data.size > 0) chunksRef.current.push(e.data);
            };

            recorder.onstop = () => {
                const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
                setAudioBlob(blob);
                stream.getTracks().forEach(track => track.stop());
            };

            recorder.start();
            setIsRecording(true);
            setRecordingTime(0);
            
            timerRef.current = setInterval(() => {
                setRecordingTime(prev => prev + 1);
            }, 1000);
            
        } catch (e) {
            alert("Microphone access denied.");
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            if (timerRef.current) clearInterval(timerRef.current);
        }
    };

    const cancelRecording = () => {
        stopRecording();
        setAudioBlob(null);
        setRecordingTime(0);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newComment.trim() && !audioBlob) return;

        try {
            let addedComment: Comment;
            if (audioBlob) {
                // Upload Audio
                const formData = new FormData();
                formData.append('file', audioBlob, 'voicenote.webm');
                formData.append('duration', recordingTime.toString());
                addedComment = await apiClient.post<Comment>(`/comments/${trackId}`, formData);
            } else {
                addedComment = await apiClient.post<Comment>(`/comments/${trackId}`, { text: newComment });
            }
            
            setComments([addedComment, ...comments]);
            setNewComment('');
            setAudioBlob(null);
            setRecordingTime(0);
        } catch (e) {
            console.error("Failed to post comment", e);
        }
    };

    const playVoiceNote = (url: string, id: string) => {
        if (playingAudioId === id) {
            audioPlayerRef.current?.pause();
            setPlayingAudioId(null);
        } else {
            if (audioPlayerRef.current) audioPlayerRef.current.pause();
            const audio = new Audio(url);
            audio.onended = () => setPlayingAudioId(null);
            audio.play();
            audioPlayerRef.current = audio;
            setPlayingAudioId(id);
        }
    };

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-y-0 right-0 w-full md:w-[400px] bg-[#16181c] border-l border-shellff-gray shadow-2xl z-[60] flex flex-col animate-slide-left">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-shellff-gray bg-[#16181c]/95 backdrop-blur">
                <div className="flex items-center gap-2">
                    <MessageSquare size={18} className="text-white" />
                    <h3 className="font-display font-bold text-white">Comments <span className="text-shellff-neutral font-normal text-sm">({comments.length})</span></h3>
                </div>
                <button onClick={onClose} className="text-shellff-neutral hover:text-white p-2">
                    Close
                </button>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                {isLoading ? (
                    <div className="text-center py-10 text-shellff-neutral animate-pulse">Loading discussion...</div>
                ) : comments.length > 0 ? (
                    comments.map(comment => (
                        <div key={comment.id} className="flex gap-3 group">
                            <img src={comment.userAvatar} className="w-8 h-8 rounded-full flex-shrink-0 object-cover border border-shellff-gray" />
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                    <span className={`text-sm font-bold ${comment.isCreator ? 'text-shellff-purple bg-shellff-purple/10 px-1.5 rounded' : 'text-white'}`}>
                                        {comment.userName}
                                        {comment.isCreator && <span className="ml-1 text-[10px] uppercase">Creator</span>}
                                    </span>
                                    <span className="text-xs text-shellff-neutral">{comment.timestamp}</span>
                                </div>
                                
                                {comment.audioUrl ? (
                                    <div className="bg-shellff-purple/20 p-2 rounded-xl flex items-center gap-3 border border-shellff-purple/30 max-w-[200px]">
                                        <button 
                                            onClick={() => playVoiceNote(comment.audioUrl!, comment.id)}
                                            className="w-8 h-8 rounded-full bg-shellff-purple flex items-center justify-center text-white shrink-0 hover:scale-105 transition-transform"
                                        >
                                            {playingAudioId === comment.id ? <Pause size={14} fill="currentColor"/> : <Play size={14} fill="currentColor" className="ml-0.5"/>}
                                        </button>
                                        <div className="flex-1">
                                            <div className="h-1 bg-white/20 rounded-full w-full mb-1 overflow-hidden">
                                                {/* Mock progress */}
                                                <div className={`h-full bg-white ${playingAudioId === comment.id ? 'w-1/2 animate-pulse' : 'w-0'}`}></div>
                                            </div>
                                            <p className="text-[10px] text-white/70 font-mono">{formatTime(comment.duration || 0)} Voice Note</p>
                                        </div>
                                    </div>
                                ) : (
                                    <p className="text-sm text-gray-300 leading-relaxed break-words">{comment.text}</p>
                                )}

                                <div className="flex items-center gap-4 mt-2">
                                    <button className="flex items-center gap-1 text-xs text-shellff-neutral hover:text-white transition-colors">
                                        <ThumbsUp size={12} /> {comment.likes || 0}
                                    </button>
                                    <button className="text-xs text-shellff-neutral hover:text-white transition-colors">Reply</button>
                                </div>
                            </div>
                            <button className="text-shellff-neutral opacity-0 group-hover:opacity-100 transition-opacity self-start p-1 hover:text-white">
                                <MoreVertical size={14} />
                            </button>
                        </div>
                    ))
                ) : (
                    <div className="text-center py-10 text-shellff-neutral">
                        <p>No comments yet.</p>
                        <p className="text-sm">Be the first to share your thoughts!</p>
                    </div>
                )}
            </div>

            {/* Input - Messenger Style */}
            <form onSubmit={handleSubmit} className="p-4 border-t border-shellff-gray bg-shellff-surface/30">
                {audioBlob && (
                    <div className="flex items-center gap-4 bg-shellff-teal/10 border border-shellff-teal p-3 rounded-xl mb-2">
                        <div className="h-8 w-8 bg-shellff-teal rounded-full flex items-center justify-center text-black">
                            <Mic size={16} />
                        </div>
                        <div className="flex-1">
                            <p className="text-white text-sm font-bold">Voice Note Recorded</p>
                            <p className="text-xs text-shellff-teal font-mono">{formatTime(recordingTime)}</p>
                        </div>
                        <button type="button" onClick={cancelRecording} className="p-2 text-shellff-neutral hover:text-white"><Trash2 size={16}/></button>
                    </div>
                )}

                {isRecording && (
                    <div className="flex items-center gap-4 bg-red-500/10 border border-red-500 p-3 rounded-xl mb-2 animate-pulse">
                        <div className="h-2 w-2 bg-red-500 rounded-full animate-ping"></div>
                        <p className="text-red-500 text-sm font-bold flex-1">Recording... {formatTime(recordingTime)}</p>
                        <button type="button" onClick={stopRecording} className="p-2 bg-red-500 text-white rounded-full hover:bg-red-600"><StopCircle size={16}/></button>
                        <button type="button" onClick={cancelRecording} className="p-2 text-shellff-neutral hover:text-white"><X size={16}/></button>
                    </div>
                )}

                {!isRecording && !audioBlob && (
                    <div className="flex items-end gap-3">
                        <img src={user.avatar} className="w-8 h-8 rounded-full mb-1 border border-shellff-gray object-cover" />
                        <div className="flex-1 flex items-end gap-2 bg-shellff-dark border border-shellff-gray rounded-2xl p-1 pr-2 transition-all focus-within:border-shellff-purple">
                            <textarea 
                                value={newComment}
                                onChange={e => setNewComment(e.target.value)}
                                placeholder="Add a comment..."
                                className="flex-1 bg-transparent border-none py-2 pl-3 text-sm text-white focus:ring-0 resize-none custom-scrollbar"
                                rows={1}
                                style={{ minHeight: '38px', maxHeight: '100px' }}
                                onInput={(e) => {
                                    e.currentTarget.style.height = 'auto';
                                    e.currentTarget.style.height = e.currentTarget.scrollHeight + 'px';
                                }}
                            />
                            {newComment.trim() ? (
                                <button 
                                    type="submit" 
                                    className="p-2 bg-shellff-teal text-black rounded-full hover:bg-shellff-teal/90 transition-colors shadow-glow-teal mb-0.5"
                                >
                                    <Send size={16} />
                                </button>
                            ) : (
                                <button 
                                    type="button" 
                                    onClick={startRecording} 
                                    className="p-2 text-shellff-neutral hover:text-red-500 transition-colors mb-0.5"
                                    title="Record Voice Note"
                                >
                                    <Mic size={20} />
                                </button>
                            )}
                        </div>
                    </div>
                )}
                
                {/* Submit button when audio is ready but not sent */}
                {audioBlob && (
                    <div className="flex justify-end mt-2">
                        <Button type="submit" size="sm" className="shadow-glow-teal">Send Voice Note</Button>
                    </div>
                )}
            </form>
        </div>
    );
};
