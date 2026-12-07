package com.gsc.hallbooking.controller;

import com.gsc.hallbooking.entity.Booking;
import com.gsc.hallbooking.entity.User;
import com.gsc.hallbooking.service.BookingService;
import com.gsc.hallbooking.service.FeedbackService;
import com.gsc.hallbooking.service.MessageService;
import com.gsc.hallbooking.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.util.List;

/**
 * DEVELOPER: INKARAN
 * CRUD: Admin Dashboard & Management System
 */
@Controller
@RequestMapping("/admin")
@RequiredArgsConstructor
public class AdminController {

    private final BookingService bookingService;
    private final FeedbackService feedbackService;
    private final UserService userService;
    private final MessageService messageService;

    /** Runs an action and turns the outcome into a flash message instead of an error page. */
    private static void attempt(Runnable action, String successMessage, RedirectAttributes redirectAttributes) {
        try {
            action.run();
            redirectAttributes.addFlashAttribute("success", successMessage);
        } catch (RuntimeException e) {
            redirectAttributes.addFlashAttribute("error", e.getMessage());
        }
    }

    // ========== BOOKINGS ==========

    @GetMapping("/dashboard")
    public String dashboard(Model model) {
        List<Booking> bookings = bookingService.getAllBookings();
        model.addAttribute("bookings", bookings);
        model.addAttribute("pendingCount", countStatus(bookings, "PENDING"));
        model.addAttribute("acceptedCount", countStatus(bookings, "ACCEPTED"));
        model.addAttribute("bookedCount", countStatus(bookings, "BOOKED"));
        return "admin/dashboard";
    }

    private static long countStatus(List<Booking> bookings, String status) {
        return bookings.stream()
                .filter(b -> b.getBookingDetails() != null && status.equals(b.getBookingDetails().getBookingStatus()))
                .count();
    }

    @PostMapping("/booking/accept/{id}")
    public String acceptBooking(@PathVariable Long id, RedirectAttributes redirectAttributes) {
        attempt(() -> bookingService.acceptBooking(id),
                "Booking accepted. Other pending requests for the same hall and date were declined automatically.",
                redirectAttributes);
        return "redirect:/admin/dashboard";
    }

    @PostMapping("/booking/reject/{id}")
    public String rejectBooking(@PathVariable Long id, RedirectAttributes redirectAttributes) {
        attempt(() -> bookingService.rejectBooking(id), "Booking rejected.", redirectAttributes);
        return "redirect:/admin/dashboard";
    }

    @PostMapping("/booking/mark-paid/{id}")
    public String markAsPaid(@PathVariable Long id, RedirectAttributes redirectAttributes) {
        attempt(() -> bookingService.markPaymentAsPaid(id), "Payment recorded - the booking is confirmed.", redirectAttributes);
        return "redirect:/admin/dashboard";
    }

    // ========== FEEDBACK ==========

    @GetMapping("/feedbacks")
    public String feedbacks(Model model) {
        model.addAttribute("feedbacks", feedbackService.getAllFeedbacks());
        return "admin/feedbacks";
    }

    @PostMapping("/feedback/approve/{id}")
    public String approveFeedback(@PathVariable Long id, RedirectAttributes redirectAttributes) {
        attempt(() -> feedbackService.approveFeedback(id), "Feedback approved - it now appears on the home page.", redirectAttributes);
        return "redirect:/admin/feedbacks";
    }

    @PostMapping("/feedback/disapprove/{id}")
    public String disapproveFeedback(@PathVariable Long id, RedirectAttributes redirectAttributes) {
        attempt(() -> feedbackService.disapproveFeedback(id), "Feedback hidden from the website.", redirectAttributes);
        return "redirect:/admin/feedbacks";
    }

    // ========== USERS ==========

    @GetMapping("/users")
    public String manageUsers(Model model) {
        List<User> users = userService.getAllUsers();
        model.addAttribute("users", users);
        model.addAttribute("totalUsers", users.size());
        model.addAttribute("activeUsers", users.stream().filter(u -> Boolean.TRUE.equals(u.getEnabled())).count());
        model.addAttribute("disabledUsers", users.stream().filter(u -> !Boolean.TRUE.equals(u.getEnabled())).count());
        model.addAttribute("adminUsers", users.stream().filter(u -> "ADMIN".equals(u.getRole())).count());
        return "admin/users";
    }

    @PostMapping("/user/toggle-status/{id}")
    public String toggleUserStatus(@PathVariable Long id, RedirectAttributes redirectAttributes) {
        attempt(() -> userService.toggleUserStatus(id), "User status updated.", redirectAttributes);
        return "redirect:/admin/users";
    }

    @PostMapping("/user/delete/{id}")
    public String deleteUser(@PathVariable Long id, RedirectAttributes redirectAttributes) {
        attempt(() -> userService.deleteUser(id), "User deleted.", redirectAttributes);
        return "redirect:/admin/users";
    }

    // ========== MESSAGING SYSTEM ==========

    /** Only customer accounts can receive direct messages. */
    private List<User> customers() {
        return messageService.getAllUsers().stream()
                .filter(u -> "USER".equals(u.getRole()))
                .toList();
    }

    @GetMapping("/messages")
    public String messages(Model model) {
        model.addAttribute("messages", messageService.getAllMessages());
        return "admin/messages";
    }

    @GetMapping("/messages/send")
    public String sendMessageForm(Model model) {
        model.addAttribute("users", customers());
        return "admin/send-message";
    }

    @PostMapping("/messages/send-broadcast")
    public String sendBroadcastMessage(@RequestParam String subject,
                                       @RequestParam String content,
                                       Authentication authentication,
                                       RedirectAttributes redirectAttributes) {
        if (subject.isBlank() || content.isBlank()) {
            redirectAttributes.addFlashAttribute("error", "Please enter a subject and a message.");
            return "redirect:/admin/messages/send";
        }
        attempt(() -> {
            User admin = userService.getCurrentUser(authentication.getName());
            messageService.sendBroadcastMessage(admin, subject.trim(), content.trim());
        }, "Broadcast sent to all customers.", redirectAttributes);
        return "redirect:/admin/messages";
    }

    @PostMapping("/messages/send-direct")
    public String sendDirectMessage(@RequestParam(required = false) Long recipientId,
                                    @RequestParam String subject,
                                    @RequestParam String content,
                                    Authentication authentication,
                                    RedirectAttributes redirectAttributes) {
        if (recipientId == null) {
            redirectAttributes.addFlashAttribute("error", "Please choose who should receive the message.");
            return "redirect:/admin/messages/send?tab=direct";
        }
        if (subject.isBlank() || content.isBlank()) {
            redirectAttributes.addFlashAttribute("error", "Please enter a subject and a message.");
            return "redirect:/admin/messages/send?tab=direct";
        }
        attempt(() -> {
            User admin = userService.getCurrentUser(authentication.getName());
            messageService.sendDirectMessage(admin, recipientId, subject.trim(), content.trim());
        }, "Message sent.", redirectAttributes);
        return "redirect:/admin/messages";
    }

    @GetMapping("/messages/view/{id}")
    public String viewMessage(@PathVariable Long id, Model model, RedirectAttributes redirectAttributes) {
        try {
            model.addAttribute("message", messageService.getMessageById(id));
            return "admin/view-message";
        } catch (RuntimeException e) {
            redirectAttributes.addFlashAttribute("error", e.getMessage());
            return "redirect:/admin/messages";
        }
    }

    @GetMapping("/messages/edit/{id}")
    public String editMessageForm(@PathVariable Long id, Model model, RedirectAttributes redirectAttributes) {
        try {
            model.addAttribute("message", messageService.getMessageById(id));
            return "admin/edit-message";
        } catch (RuntimeException e) {
            redirectAttributes.addFlashAttribute("error", e.getMessage());
            return "redirect:/admin/messages";
        }
    }

    @PostMapping("/messages/update/{id}")
    public String updateMessage(@PathVariable Long id,
                                @RequestParam String subject,
                                @RequestParam String content,
                                RedirectAttributes redirectAttributes) {
        if (subject.isBlank() || content.isBlank()) {
            redirectAttributes.addFlashAttribute("error", "Subject and message can't be empty.");
            return "redirect:/admin/messages/edit/" + id;
        }
        attempt(() -> messageService.updateMessage(id, subject.trim(), content.trim()), "Message updated.", redirectAttributes);
        return "redirect:/admin/messages";
    }

    @PostMapping("/messages/delete/{id}")
    public String deleteMessage(@PathVariable Long id, RedirectAttributes redirectAttributes) {
        attempt(() -> messageService.deleteMessage(id), "Message deleted.", redirectAttributes);
        return "redirect:/admin/messages";
    }

    @GetMapping("/messages/filter")
    public String filterMessages(@RequestParam String type, Model model) {
        model.addAttribute("messages", messageService.getMessagesByType(type));
        model.addAttribute("filterType", type);
        return "admin/messages";
    }
}
