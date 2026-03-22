import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  Search, 
  Moon, 
  Sun, 
  Bell, 
  HelpCircle, 
  X, 
  Check,
  CheckCheck,
  Calendar,
  Gift,
  AlertCircle,
  Settings,
  Megaphone,
  User,
  LogOut,
  ChevronDown,
  ChevronRight,
  MessageCircle
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import './Header.css';

const Header = () => {
  const navigate = useNavigate();
  const { user, logout, isAdmin } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showFAQ, setShowFAQ] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [faqs, setFaqs] = useState([]);
  const [faqCategories, setFaqCategories] = useState([]);
  const [activeFaqCategory, setActiveFaqCategory] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  
  const notifRef = useRef(null);
  const profileRef = useRef(null);
  
  // Current logged-in user ID from auth context
  const currentUserId = user?.employee_id || 1;

  useEffect(() => {
    if (user) {
      fetchNotifications();
      fetchFAQs();
      fetchCurrentUser();
    }
  }, [user]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfileMenu(false);
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await fetch(`http://localhost:5000/api/notifications?user_id=${currentUserId}`);
      const data = await res.json();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unread_count || 0);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  };

  const fetchFAQs = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/faqs');
      const data = await res.json();
      setFaqs(data.faqs || []);
      setFaqCategories(data.categories || []);
    } catch (error) {
      console.error('Error fetching FAQs:', error);
    }
  };

  const fetchCurrentUser = async () => {
    try {
      const res = await fetch(`http://localhost:5000/api/profile/${currentUserId}`);
      const data = await res.json();
      setCurrentUser(data);
    } catch (error) {
      console.error('Error fetching user:', error);
    }
  };

  const markAsRead = async (id) => {
    try {
      await fetch(`http://localhost:5000/api/notifications/${id}/read`, {
        method: 'PATCH'
      });
      fetchNotifications();
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await fetch('http://localhost:5000/api/notifications/mark-all-read', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: currentUserId })
      });
      fetchNotifications();
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'birthday': return <Gift size={16} className="notif-icon birthday" />;
      case 'event': return <Calendar size={16} className="notif-icon event" />;
      case 'leave': return <AlertCircle size={16} className="notif-icon leave" />;
      case 'announcement': return <Megaphone size={16} className="notif-icon announcement" />;
      case 'system': return <Settings size={16} className="notif-icon system" />;
      default: return <Bell size={16} className="notif-icon" />;
    }
  };

  const formatTimeAgo = (dateStr) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  };

  const getInitials = (firstName, lastName) => {
    return `${firstName?.charAt(0) || ''}${lastName?.charAt(0) || ''}`.toUpperCase();
  };

  return (
    <header className="header">
      <div className="header-left">
        <button className="menu-toggle">
          <span></span>
          <span></span>
          <span></span>
        </button>
        <div className="search-bar">
          <Search size={18} className="search-icon" />
          <input 
            type="text" 
            placeholder="Search employees, departments..." 
            className="search-input"
          />
        </div>
      </div>

      <div className="header-right">
        {/* Theme Toggle */}
        <button 
          className="header-icon-btn" 
          onClick={toggleTheme}
          title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
        >
          {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
        </button>
        
        {/* Notifications */}
        <div className="header-dropdown-container" ref={notifRef}>
          <button 
            className={`header-icon-btn notification-btn ${showNotifications ? 'active' : ''}`}
            onClick={() => setShowNotifications(!showNotifications)}
          >
            <Bell size={20} />
            {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
          </button>
          
          {showNotifications && (
            <div className="notification-dropdown">
              <div className="dropdown-header">
                <h3>Notifications</h3>
                {unreadCount > 0 && (
                  <button className="mark-all-read" onClick={markAllAsRead}>
                    <CheckCheck size={14} />
                    Mark all read
                  </button>
                )}
              </div>
              
              <div className="notification-list">
                {notifications.length === 0 ? (
                  <div className="no-notifications">
                    <Bell size={32} />
                    <p>No notifications</p>
                  </div>
                ) : (
                  notifications.slice(0, 8).map((notif) => (
                    <div 
                      key={notif.id} 
                      className={`notification-item ${notif.is_read ? 'read' : 'unread'}`}
                      onClick={() => !notif.is_read && markAsRead(notif.id)}
                    >
                      <div className="notif-icon-wrap">
                        {getNotificationIcon(notif.type)}
                      </div>
                      <div className="notif-content">
                        <strong>{notif.title}</strong>
                        <p>{notif.message}</p>
                        <span className="notif-time">{formatTimeAgo(notif.created_at)}</span>
                      </div>
                      {!notif.is_read && <div className="unread-dot" />}
                    </div>
                  ))
                )}
              </div>
              
              {notifications.length > 0 && (
                <div className="dropdown-footer">
                  <button onClick={() => { setShowNotifications(false); }}>
                    View All Notifications
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
        
        {/* FAQ / Help */}
        <button 
          className={`header-icon-btn ${showFAQ ? 'active' : ''}`}
          onClick={() => setShowFAQ(true)}
          title="Help & FAQ"
        >
          <HelpCircle size={20} />
        </button>
        
        {/* Profile Menu */}
        <div className="header-dropdown-container" ref={profileRef}>
          <button 
            className={`header-user ${showProfileMenu ? 'active' : ''}`}
            onClick={() => setShowProfileMenu(!showProfileMenu)}
          >
            <div className={`header-user-avatar ${currentUser?.avatar_color || 'blue'}`}>
              <span>{currentUser ? getInitials(currentUser.first_name, currentUser.last_name) : 'RK'}</span>
            </div>
            <ChevronDown size={16} className="chevron" />
          </button>
          
          {showProfileMenu && (
            <div className="profile-dropdown">
              <div className="profile-dropdown-header">
                <div className={`profile-avatar ${currentUser?.avatar_color || 'blue'}`}>
                  {currentUser ? getInitials(currentUser.first_name, currentUser.last_name) : 'RK'}
                </div>
                <div className="profile-info">
                  <strong>{currentUser ? `${currentUser.first_name} ${currentUser.last_name}` : 'Rajesh Kumar'}</strong>
                  <span>{currentUser?.role || 'CEO'}</span>
                  <span className="profile-email">{currentUser?.email || 'rajesh.kumar@dreambot.com'}</span>
                </div>
              </div>
              
              <div className="profile-dropdown-menu">
                <button onClick={() => { navigate('/profile'); setShowProfileMenu(false); }}>
                  <User size={16} />
                  My Profile
                </button>
                {isAdmin() && (
                  <button onClick={() => { navigate('/system-settings'); setShowProfileMenu(false); }}>
                    <Settings size={16} />
                    Settings
                  </button>
                )}
                <hr />
                <button className="logout-btn" onClick={() => { logout(); navigate('/login'); }}>
                  <LogOut size={16} />
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* FAQ Modal */}
      {showFAQ && (
        <div className="modal-overlay" onClick={() => setShowFAQ(false)}>
          <div className="faq-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>
                <HelpCircle size={24} />
                Help & FAQ
              </h2>
              <button className="modal-close" onClick={() => setShowFAQ(false)}>
                <X size={20} />
              </button>
            </div>
            
            <div className="faq-content">
              <div className="faq-categories">
                <button 
                  className={`faq-category ${activeFaqCategory === null ? 'active' : ''}`}
                  onClick={() => setActiveFaqCategory(null)}
                >
                  All Topics
                </button>
                {faqCategories.map((cat, idx) => (
                  <button 
                    key={idx}
                    className={`faq-category ${activeFaqCategory === cat ? 'active' : ''}`}
                    onClick={() => setActiveFaqCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              
              <div className="faq-list">
                {faqs
                  .filter(faq => !activeFaqCategory || faq.category === activeFaqCategory)
                  .map((faq) => (
                    <details key={faq.id} className="faq-item">
                      <summary>
                        <span className="faq-category-badge">{faq.category}</span>
                        <span className="faq-question">{faq.question}</span>
                        <ChevronRight size={18} className="faq-chevron" />
                      </summary>
                      <div className="faq-answer">
                        <p>{faq.answer}</p>
                      </div>
                    </details>
                  ))
                }
              </div>
              
              <div className="faq-contact">
                <MessageCircle size={20} />
                <div>
                  <strong>Still need help?</strong>
                  <p>Contact HR at <a href="mailto:hr@dreambot.com">hr@dreambot.com</a></p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;
