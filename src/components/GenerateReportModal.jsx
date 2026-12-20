import { useState } from 'react';
import {
    X,
    Sparkles,
    Calendar,
    CheckCircle2,
    Clock,
    Layers,
    AlertCircle,
} from 'lucide-react';
import { Button } from './ui';
import { useToast } from './Toast';
import { api } from '../lib/api';

export default function GenerateReportModal({
    isOpen = false,
    onClose = () => {},
    workspace = null,
    onSuccess = () => {},
}) {
    const toast = useToast();
    const [type, setType] = useState('daily'); // 'daily' | 'weekly' | 'monthly'
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState(null);

    if (!isOpen) return null;

    const handleGenerate = async () => {
        if (!workspace?.id && workspace !== 'all') {
            toast.error('Please select an active workspace to generate a report.');
            return;
        }

        setIsGenerating(true);
        setError(null);

        try {
            const res = await api.workReports.generate({
                workspace_id: workspace?.id,
                type,
            });

            toast.success(`Successfully generated ${type} work report!`);
            onSuccess(res.data);
            onClose();
        } catch (err) {
            setError(err.message || 'Failed to generate report. Make sure there are tasks or logs recorded.');
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
            <div className="fixed inset-0" onClick={() => !isGenerating && onClose()} aria-hidden="true" />
            <div className="relative z-10 w-full max-w-md rounded-2xl border border-line bg-panel p-6 shadow-2xl transition-all">
                {/* Header */}
                <div className="flex items-center justify-between pb-4 border-b border-line">
                    <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-lg bg-accent/10 text-accent-text flex items-center justify-center">
                            <Sparkles className="h-4 w-4" />
                        </div>
                        <div>
                            <h2 className="text-base font-bold tracking-tight text-ink-bright">
                                Generate Work Report
                            </h2>
                            <p className="text-[11px] text-muted">
                                Auto-compile tasks and work logs for {workspace?.name || 'this workspace'}.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isGenerating}
                        className="rounded-full p-1.5 text-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer disabled:opacity-50"
                        title="Close"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {error && (
                    <div className="mt-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                {/* Form Selection */}
                <div className="mt-4 space-y-4 text-xs">
                    <div>
                        <label className="block text-[11px] font-semibold text-muted mb-2">
                            Select Report Period
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                            {[
                                { id: 'daily', label: 'Daily', desc: 'Today’s work' },
                                { id: 'weekly', label: 'Weekly', desc: 'This week' },
                                { id: 'monthly', label: 'Monthly', desc: 'This month' },
                            ].map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => setType(item.id)}
                                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                                        type === item.id
                                            ? 'border-accent bg-accent/10 shadow-xs'
                                            : 'border-line bg-surface hover:border-line-strong'
                                    }`}
                                >
                                    <p className="font-bold text-ink-bright text-xs">{item.label}</p>
                                    <p className="text-[10px] text-muted mt-0.5">{item.desc}</p>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="p-3 rounded-xl bg-surface-subtle/60 border border-line space-y-1 text-muted text-[11px] leading-relaxed">
                        <p className="font-semibold text-ink">What will be included?</p>
                        <ul className="list-disc pl-4 space-y-0.5">
                            <li>Verified completed work logs and deliverables</li>
                            <li>In-progress tasks and active stories</li>
                            <li>Jira-style deliverables table and summary markdown</li>
                            <li>Shareable public portal link for clients and managers</li>
                        </ul>
                    </div>
                </div>

                {/* Footer */}
                <div className="mt-6 pt-4 border-t border-line flex items-center justify-end gap-2">
                    <Button
                        size="sm"
                        variant="secondary"
                        onClick={onClose}
                        disabled={isGenerating}
                    >
                        Cancel
                    </Button>

                    <Button
                        size="sm"
                        variant="primary"
                        onClick={handleGenerate}
                        disabled={isGenerating}
                    >
                        {isGenerating ? (
                            <span className="flex items-center gap-1.5">
                                <Sparkles className="h-3.5 w-3.5 animate-spin" /> Compiling...
                            </span>
                        ) : (
                            <span className="flex items-center gap-1.5">
                                <Sparkles className="h-3.5 w-3.5" /> Generate Report
                            </span>
                        )}
                    </Button>
                </div>
            </div>
        </div>
    );
}

