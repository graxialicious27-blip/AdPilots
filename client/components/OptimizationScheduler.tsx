import React, { useState, useEffect } from 'react';
import { 
  Box, 
  Button, 
  Card, 
  CardContent, 
  CardHeader, 
  Chip, 
  Dialog, 
  DialogActions, 
  DialogContent, 
  DialogTitle, 
  FormControl, 
  FormControlLabel, 
  FormLabel, 
  Grid, 
  IconButton, 
  InputLabel, 
  MenuItem, 
  Radio, 
  RadioGroup, 
  Select, 
  TextField, 
  Typography 
} from '@mui/material';
import { 
  Add as AddIcon, 
  Delete as DeleteIcon, 
  Edit as EditIcon, 
  Pause as PauseIcon, 
  PlayArrow as PlayArrowIcon, 
  Schedule as ScheduleIcon, 
  FlashOn as FlashOnIcon 
} from '@mui/icons-material';
import { useParams } from 'react-router-dom';
import { useSnackbar } from 'notistack';

interface ScheduledOptimization {
  id: string;
  campaignId: string;
  name: string;
  description: string;
  type: 'general' | 'audience' | 'budget' | 'bidding' | 'creative';
  frequency: 'hourly' | 'daily' | 'weekly' | 'monthly';
  dayOfWeek?: number;
  dayOfMonth?: number;
  hour?: number;
  minute?: number;
  isActive: boolean;
  lastRunTime?: string;
  nextRunTime: string;
  createdAt: string;
  updatedAt: string;
}

interface ScheduleFormData {
  name: string;
  description: string;
  type: 'general' | 'audience' | 'budget' | 'bidding' | 'creative';
  frequency: 'hourly' | 'daily' | 'weekly' | 'monthly';
  dayOfWeek?: number;
  dayOfMonth?: number;
  hour?: number;
  minute?: number;
}

const initialFormData: ScheduleFormData = {
  name: '',
  description: '',
  type: 'general',
  frequency: 'daily',
  hour: 0,
  minute: 0
};

const OptimizationScheduler: React.FC = () => {
  const { id: campaignId } = useParams<{ id: string }>();
  const { enqueueSnackbar } = useSnackbar();
  
  const [scheduledOptimizations, setScheduledOptimizations] = useState<ScheduledOptimization[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [openDialog, setOpenDialog] = useState<boolean>(false);
  const [formData, setFormData] = useState<ScheduleFormData>(initialFormData);
  const [editMode, setEditMode] = useState<boolean>(false);
  const [currentId, setCurrentId] = useState<string | null>(null);

  useEffect(() => {
    if (campaignId) {
      fetchScheduledOptimizations();
    }
  }, [campaignId]);

  const fetchScheduledOptimizations = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/campaigns/${campaignId}/scheduled-optimizations`);
      if (!response.ok) throw new Error('Failed to fetch scheduled optimizations');
      const data = await response.json();
      setScheduledOptimizations(data);
    } catch (error) {
      console.error('Error fetching scheduled optimizations:', error);
      enqueueSnackbar('Failed to load scheduled optimizations', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (edit: boolean = false, optimization?: ScheduledOptimization) => {
    if (edit && optimization) {
      setFormData({
        name: optimization.name,
        description: optimization.description,
        type: optimization.type,
        frequency: optimization.frequency,
        dayOfWeek: optimization.dayOfWeek,
        dayOfMonth: optimization.dayOfMonth,
        hour: optimization.hour,
        minute: optimization.minute
      });
      setCurrentId(optimization.id);
      setEditMode(true);
    } else {
      setFormData(initialFormData);
      setEditMode(false);
      setCurrentId(null);
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | { name?: string; value: unknown }>) => {
    const { name, value } = e.target;
    if (name) {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const handleSubmit = async () => {
    try {
      if (editMode && currentId) {
        const response = await fetch(`/api/scheduled-optimizations/${currentId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData)
        });
        if (!response.ok) throw new Error('Failed to update scheduled optimization');
        enqueueSnackbar('Scheduled optimization updated successfully', { variant: 'success' });
      } else {
        const response = await fetch(`/api/campaigns/${campaignId}/scheduled-optimizations`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData)
        });
        if (!response.ok) throw new Error('Failed to create scheduled optimization');
        enqueueSnackbar('Scheduled optimization created successfully', { variant: 'success' });
      }
      handleCloseDialog();
      fetchScheduledOptimizations();
    } catch (error) {
      console.error('Error saving scheduled optimization:', error);
      enqueueSnackbar('Failed to save scheduled optimization', { variant: 'error' });
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this scheduled optimization?')) {
      try {
        const response = await fetch(`/api/scheduled-optimizations/${id}`, {
          method: 'DELETE'
        });
        if (!response.ok) throw new Error('Failed to delete scheduled optimization');
        enqueueSnackbar('Scheduled optimization deleted successfully', { variant: 'success' });
        fetchScheduledOptimizations();
      } catch (error) {
        console.error('Error deleting scheduled optimization:', error);
        enqueueSnackbar('Failed to delete scheduled optimization', { variant: 'error' });
      }
    }
  };

  const handlePauseResume = async (id: string, isActive: boolean) => {
    try {
      const endpoint = isActive ? 'pause' : 'resume';
      const response = await fetch(`/api/scheduled-optimizations/${id}/${endpoint}`, {
        method: 'POST'
      });
      if (!response.ok) throw new Error(`Failed to ${endpoint} scheduled optimization`);
      enqueueSnackbar(`Scheduled optimization ${isActive ? 'paused' : 'resumed'} successfully`, { variant: 'success' });
      fetchScheduledOptimizations();
    } catch (error) {
      console.error(`Error ${isActive ? 'pausing' : 'resuming'} scheduled optimization:`, error);
      enqueueSnackbar(`Failed to ${isActive ? 'pause' : 'resume'} scheduled optimization`, { variant: 'error' });
    }
  };

  const handleRunNow = async (id: string) => {
    try {
      const response = await fetch(`/api/scheduled-optimizations/${id}/run-now`, {
        method: 'POST'
      });
      if (!response.ok) throw new Error('Failed to run scheduled optimization');
      enqueueSnackbar('Optimization started successfully', { variant: 'success' });
      fetchScheduledOptimizations();
    } catch (error) {
      console.error('Error running scheduled optimization:', error);
      enqueueSnackbar('Failed to run optimization', { variant: 'error' });
    }
  };

  const getFrequencyText = (optimization: ScheduledOptimization) => {
    switch (optimization.frequency) {
      case 'hourly':
        return `Every hour at ${optimization.minute} minutes`;
      case 'daily':
        return `Daily at ${optimization.hour}:${optimization.minute?.toString().padStart(2, '0')}`;
      case 'weekly':
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        return `Weekly on ${days[optimization.dayOfWeek || 0]} at ${optimization.hour}:${optimization.minute?.toString().padStart(2, '0')}`;
      case 'monthly':
        return `Monthly on day ${optimization.dayOfMonth} at ${optimization.hour}:${optimization.minute?.toString().padStart(2, '0')}`;
      default:
        return optimization.frequency;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'general': return 'primary';
      case 'audience': return 'secondary';
      case 'budget': return 'success';
      case 'bidding': return 'warning';
      case 'creative': return 'info';
      default: return 'default';
    }
  };

  const renderFrequencyOptions = () => {
    switch (formData.frequency) {
      case 'weekly':
        return (
          <FormControl fullWidth margin="normal">
            <InputLabel>Day of Week</InputLabel>
            <Select
              name="dayOfWeek"
              value={formData.dayOfWeek || 0}
              onChange={handleInputChange}
              label="Day of Week"
            >
              <MenuItem value={0}>Sunday</MenuItem>
              <MenuItem value={1}>Monday</MenuItem>
              <MenuItem value={2}>Tuesday</MenuItem>
              <MenuItem value={3}>Wednesday</MenuItem>
              <MenuItem value={4}>Thursday</MenuItem>
              <MenuItem value={5}>Friday</MenuItem>
              <MenuItem value={6}>Saturday</MenuItem>
            </Select>
          </FormControl>
        );
      case 'monthly':
        return (
          <FormControl fullWidth margin="normal">
            <InputLabel>Day of Month</InputLabel>
            <Select
              name="dayOfMonth"
              value={formData.dayOfMonth || 1}
              onChange={handleInputChange}
              label="Day of Month"
            >
              {Array.from({ length: 31 }, (_, i) => i + 1).map(day => (
                <MenuItem key={day} value={day}>{day}</MenuItem>
              ))}
            </Select>
          </FormControl>
        );
      default:
        return null;
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" component="h1">
          <ScheduleIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
          Optimization Scheduler
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
        >
          Schedule New Optimization
        </Button>
      </Box>

      {loading ? (
        <Typography>Loading scheduled optimizations...</Typography>
      ) : scheduledOptimizations.length === 0 ? (
        <Typography>No scheduled optimizations found. Create one to get started.</Typography>
      ) : (
        <Grid container spacing={3}>
          {scheduledOptimizations.map(optimization => (
            <Grid item xs={12} md={6} lg={4} key={optimization.id}>
              <Card>
                <CardHeader
                  title={optimization.name}
                  subheader={`Next run: ${new Date(optimization.nextRunTime).toLocaleString()}`}
                  action={
                    <Box>
                      <IconButton onClick={() => handleRunNow(optimization.id)} title="Run now">
                        <FlashOnIcon />
                      </IconButton>
                      <IconButton onClick={() => handlePauseResume(optimization.id, optimization.isActive)} title={optimization.isActive ? 'Pause' : 'Resume'}>
                        {optimization.isActive ? <PauseIcon /> : <PlayArrowIcon />}
                      </IconButton>
                      <IconButton onClick={() => handleOpenDialog(true, optimization)} title="Edit">
                        <EditIcon />
                      </IconButton>
                      <IconButton onClick={() => handleDelete(optimization.id)} title="Delete">
                        <DeleteIcon />
                      </IconButton>
                    </Box>
                  }
                />
                <CardContent>
                  <Box sx={{ mb: 2 }}>
                    <Chip 
                      label={optimization.type.charAt(0).toUpperCase() + optimization.type.slice(1)} 
                      color={getTypeColor(optimization.type) as any}
                      sx={{ mr: 1 }}
                    />
                    <Chip 
                      label={optimization.isActive ? 'Active' : 'Paused'} 
                      color={optimization.isActive ? 'success' : 'default'}
                    />
                  </Box>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                    {optimization.description}
                  </Typography>
                  <Typography variant="body2">
                    <strong>Frequency:</strong> {getFrequencyText(optimization)}
                  </Typography>
                  {optimization.lastRunTime && (
                    <Typography variant="body2">
                      <strong>Last run:</strong> {new Date(optimization.lastRunTime).toLocaleString()}
                    </Typography>
                  )}
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>{editMode ? 'Edit Scheduled Optimization' : 'Schedule New Optimization'}</DialogTitle>
        <DialogContent>
          <TextField
            name="name"
            label="Name"
            value={formData.name}
            onChange={handleInputChange}
            fullWidth
            margin="normal"
            required
          />
          <TextField
            name="description"
            label="Description"
            value={formData.description}
            onChange={handleInputChange}
            fullWidth
            margin="normal"
            multiline
            rows={2}
          />
          <FormControl fullWidth margin="normal">
            <FormLabel>Optimization Type</FormLabel>
            <RadioGroup
              name="type"
              value={formData.type}
              onChange={handleInputChange}
              row
            >
              <FormControlLabel value="general" control={<Radio />} label="General" />
              <FormControlLabel value="audience" control={<Radio />} label="Audience" />
              <FormControlLabel value="budget" control={<Radio />} label="Budget" />
              <FormControlLabel value="bidding" control={<Radio />} label="Bidding" />
              <FormControlLabel value="creative" control={<Radio />} label="Creative" />
            </RadioGroup>
          </FormControl>
          <FormControl fullWidth margin="normal">
            <FormLabel>Frequency</FormLabel>
            <RadioGroup
              name="frequency"
              value={formData.frequency}
              onChange={handleInputChange}
              row
            >
              <FormControlLabel value="hourly" control={<Radio />} label="Hourly" />
              <FormControlLabel value="daily" control={<Radio />} label="Daily" />
              <FormControlLabel value="weekly" control={<Radio />} label="Weekly" />
              <FormControlLabel value="monthly" control={<Radio />} label="Monthly" />
            </RadioGroup>
          </FormControl>
          
          {renderFrequencyOptions()}
          
          {formData.frequency !== 'hourly' && (
            <FormControl fullWidth margin="normal">
              <InputLabel>Hour</InputLabel>
              <Select
                name="hour"
                value={formData.hour || 0}
                onChange={handleInputChange}
                label="Hour"
              >
                {Array.from({ length: 24 }, (_, i) => i).map(hour => (
                  <MenuItem key={hour} value={hour}>{hour}</MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
          
          <FormControl fullWidth margin="normal">
            <InputLabel>Minute</InputLabel>
            <Select
              name="minute"
              value={formData.minute || 0}
              onChange={handleInputChange}
              label="Minute"
            >
              {Array.from({ length: 60 }, (_, i) => i).map(minute => (
                <MenuItem key={minute} value={minute}>{minute}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained" color="primary">
            {editMode ? 'Update' : 'Schedule'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default OptimizationScheduler;