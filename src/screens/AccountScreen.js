/** AccountScreen.js: the optional account that keeps a player's progress (src/account.js). */
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { INK, NOTE, PAPER, WARN, BODY } from '../look';
import * as account from '../account';
import { useBackButton } from '../backButton';
import { Button, Page, Segments, click, words } from '../components/ui';

const SHORTEST = 8; // characters in a new password

const Field = ({ label, ...rest }) => (
  <View style={{ gap: 5 }}>
    <Text style={words.strong}>{label}</Text>
    <TextInput style={styles.input} accessibilityLabel={label} placeholderTextColor={NOTE} autoCapitalize="none" autoCorrect={false} {...rest} />
  </View>
);
const EmailField = props => <Field label="Email" inputMode="email" autoComplete="email" maxLength={254} {...props} />;

/** A real form, so that the browser offers to remember the password. */
const Form = ({ onSend, children }) => (
  <form onSubmit={(e) => { e.preventDefault(); onSend(); }} style={{ display: 'flex', flexDirection: 'column', gap: 14, margin: '18px 0 0' }}>
    {children}
  </form>
);

const Link = ({ label, onPress }) => (
  <TouchableOpacity style={styles.link} onPress={click(onPress)} accessibilityRole="button">
    <Text style={[words.strong, { textDecorationLine: 'underline' }]}>{label}</Text>
  </TouchableOpacity>
);

/** Runs one job at a time and keeps what to tell about it: { text, bad }. */
function useJob() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const running = useRef(false);
  const run = async (job) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setNote(null);
    try { setNote({ text: await job() }); } catch (e) { setNote({ text: account.errorWords(e), bad: true }); }
    running.current = false;
    setBusy(false);
  };
  return { busy, note, setNote, run };
}
const Note = ({ note }) => (
  <Text style={[words.body, note?.bad && { color: WARN }]} aria-live="polite">{note?.text ?? ''}</Text>
);

function Guest({ job, view, setView }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const isNew = view === 'create';
  const say = (text) => job.setNote({ text, bad: true });

  const send = () => {
    if (!email.trim()) { say('Please type your email.'); return; }
    if (view === 'reset') {
      job.run(async () => {
        await account.sendReset(email);
        return `If there is an account for ${email.trim()}, an email is on its way. Look in your spam folder too.`;
      });
      return;
    }
    if (!password) { say('Please type your password.'); return; }
    if (isNew && password.length < SHORTEST) { say(`Please choose a password of at least ${SHORTEST} characters.`); return; }
    job.run(async () => { await (isNew ? account.signUp : account.signIn)(email, password); });
  };

  if (view === 'reset') {
    return (
      <Form onSend={send}>
        <Text style={words.body}>Type the email of your account. We send you a link to choose a new password.</Text>
        <EmailField value={email} onChangeText={setEmail} onSubmitEditing={send} />
        <Note note={job.note} />
        <Button label={job.busy ? 'Sending…' : 'Send the link'} wide style={styles.middle} onPress={send} />
        <Link label="Back to sign in" onPress={() => setView('in')} />
      </Form>
    );
  }
  return (
    <>
      <Text style={[words.body, { marginTop: 10, marginBottom: 16 }]}>
        Your progress is only on this device. With an account it is kept safe, and you can go on with it on another one. You can always play without.
      </Text>
      <Segments label="Account" options={[['create', 'New account'], ['in', 'Sign in']]} value={view} onPick={setView} />
      <Form onSend={send} key={view}>
        <EmailField value={email} onChangeText={setEmail} onSubmitEditing={send} />
        <Field
          label={isNew ? `Password, at least ${SHORTEST} characters` : 'Password'} secureTextEntry maxLength={200}
          autoComplete={isNew ? 'new-password' : 'current-password'} value={password} onChangeText={setPassword} onSubmitEditing={send}
        />
        <Note note={job.note} />
        <Button label={job.busy ? 'One moment…' : isNew ? 'Create account' : 'Sign in'} wide style={styles.middle} onPress={send} />
        {!isNew && <Link label="Forgot password?" onPress={() => setView('reset')} />}
      </Form>
      <Text style={[words.note, { marginTop: 18 }]}>
        We keep your email, your progress in this game and your name for the leaderboard, with Google Firebase, and use them for nothing else. You can delete all of it here at any time. Children: please ask a parent first.
      </Text>
    </>
  );
}

const BACKUP = {
  busy: 'Saving to your account…',
  done: 'Your progress is saved in your account.',
  waiting: 'Not saved in your account yet. It is safe on this device, and we keep trying.',
};

function Member({ user, backup, job, view, setView }) {
  const [password, setPassword] = useState('');
  useEffect(() => { // confirmed meanwhile, in the mail app?
    const look = () => { if (!document.hidden) account.refresh(); };
    look();
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);

  if (view === 'delete') {
    const send = () => {
      if (!password) { job.setNote({ text: 'Please type your password.', bad: true }); return; }
      job.run(async () => { await account.deleteAccount(password); setView('create'); return 'Your account is deleted. Your progress is still on this device.'; });
    };
    return (
      <Form onSend={send}>
        <Text style={words.body}>This deletes your account and the progress saved in it. It cannot be undone. The progress on this device stays, and so do your names on the leaderboard.</Text>
        <input type="email" autoComplete="username" value={user.email} readOnly hidden />
        <Field label="Your password" secureTextEntry autoComplete="current-password" value={password} onChangeText={setPassword} onSubmitEditing={send} />
        <Note note={job.note} />
        <Button label="Keep my account" wide style={styles.middle} onPress={() => setView('in')} />
        <Button label={job.busy ? 'Deleting…' : 'Delete'} wide outline style={styles.middle} accessibilityLabel="Delete my account" onPress={send} />
      </Form>
    );
  }
  return (
    <View style={{ gap: 14, marginTop: 10 }}>
      <View>
        <Text style={words.note}>Signed in as</Text>
        <Text style={[words.strong, { overflowWrap: 'anywhere' }]}>{user.email}</Text>
      </View>
      <Text style={words.body} aria-live="polite">{BACKUP[backup]}</Text>
      {backup === 'waiting' && <Link label="Try now" onPress={account.tryAgain} />}
      {!user.confirmed && (
        <View style={styles.box}>
          <Text style={words.strong}>Please confirm your email</Text>
          <Text style={words.body}>We sent a link to this address. If it has a mistake in it, you cannot choose a new password later.</Text>
          <Link label="Send it again" onPress={() => job.run(async () => { await account.sendConfirmation(); return 'Sent. Look in your spam folder too.'; })} />
        </View>
      )}
      <Note note={job.note} />
      <Button
        label={job.busy ? 'One moment…' : 'Sign out'} wide outline style={styles.middle}
        onPress={() => job.run(async () => {
          const safe = await account.signOut();
          setView('in');
          return safe ? 'You are signed out. Your progress is in your account: sign in to get it back.'
            : 'You are signed out. Your newest progress could not be sent. It waits on this device until you sign in here again.';
        })}
      />
      <Link label="Delete my account" onPress={() => setView('delete')} />
    </View>
  );
}

export default function AccountScreen({ navigation }) {
  const { user, backup } = account.useAccount();
  const job = useJob();
  const [view, set] = useState('create'); // or 'in', 'reset', 'delete'
  const setView = (to) => { job.setNote(null); set(to); };
  const back = () => (view === 'reset' || view === 'delete' ? setView('in') : navigation.goBack());
  useBackButton(back);
  const title = user ? (view === 'delete' ? 'Delete account?' : 'Your account') : view === 'reset' ? 'New password' : 'Keep my progress';
  return (
    <Page title={title} onBack={back}>
      {user === undefined ? null
        : user ? <Member user={user} backup={backup} job={job} view={view} setView={setView} />
          : <Guest job={job} view={view === 'delete' ? 'create' : view} setView={setView} />}
    </Page>
  );
}

const styles = StyleSheet.create({
  input: {
    width: '100%', height: 48, borderRadius: 24, borderWidth: 2, borderColor: INK, backgroundColor: PAPER, paddingHorizontal: 18,
    fontFamily: BODY, fontSize: 17, color: INK,
  },
  link: { minHeight: 44, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  middle: { alignSelf: 'center' },
  box: { borderWidth: 2, borderColor: INK, borderRadius: 16, paddingHorizontal: 16, paddingTop: 12, backgroundColor: '#FFFCF7' },
});
