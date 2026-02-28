import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://ckdgorbzpjmegvxyyziy.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNrZGdvcmJ6cGptZWd2eHl5eml5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIyNDk3MTAsImV4cCI6MjA4NzgyNTcxMH0.vonUWDYfqv9WZMS_ZXRL4IXajBy5qi2YHGrn1yYD1mo';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
        persistSession: false,
    },
});
